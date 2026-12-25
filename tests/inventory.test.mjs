import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { PNG, client, createAdmin, startServer } from './helpers.mjs';

let server;
let admin;
let visitor;
before(async () => {
  server = await startServer();
  admin = await createAdmin(server.url);
  visitor = client(server.url);
});
after(() => server.stop());

const addCar = async (fields = {}) => {
  const result = await admin.post('/api/admin/cars', { make: 'Hyundai', model: 'Verna', status: 'available', ...fields });
  assert.equal(result.status, 201, result.text);
  return result.json.car;
};
const upload = (carId, files) => {
  const form = new FormData();
  for (const [name, bytes] of files) form.append('files', new Blob([bytes]), name);
  form.append('meta', JSON.stringify(files.map(() => ({ width: 640, height: 480 }))));
  return admin.post(`/api/admin/cars/${carId}/images`, form);
};
const storedFiles = async () =>
  (await readdir(path.join(server.dataDir, 'uploads'), { recursive: true })).filter((name) => /\.\w+$/.test(name));

test('homepage shows newest cars until one is featured', async () => {
  const plain = await addCar({ model: 'Aura' });
  let home = (await visitor.get('/api/public/bootstrap')).json;
  assert.deepEqual(home.featured.map((car) => car.id), [plain.id]);
  const chosen = await addCar({ model: 'i20', featured: true });
  home = (await visitor.get('/api/public/bootstrap')).json;
  assert.deepEqual(home.featured.map((car) => car.id), [chosen.id]);
});

test('car fields are cleaned and kept, including search text', async () => {
  const car = await addCar({ registrationState: 'UP17', seoTitle: 'My title', seoDescription: 'My text' });
  assert.equal(car.registrationState, 'Uttar Pradesh');
  const edited = await admin.put(`/api/admin/cars/${car.id}`, { ...car, features: '', price: '500000' });
  assert.equal(edited.status, 200, edited.text);
  assert.equal(edited.json.car.seoTitle, 'My title');
  assert.equal(edited.json.car.price, 500000);
  assert.equal((await admin.post('/api/admin/cars', { make: '', model: '' })).status, 400);
});

test('a likely duplicate listing asks first', async () => {
  const fields = { make: 'Tata', model: 'Tiago', kilometers: '42000', price: '400000' };
  await addCar(fields);
  const again = await admin.post('/api/admin/cars', fields);
  assert.equal(again.status, 409);
  assert.equal(again.json.code, 'duplicate');
  await addCar({ ...fields, allowDuplicate: true });
});

test('CNG filter includes petrol cars with a CNG kit', async () => {
  const car = await addCar({ model: 'Santro', fuelType: 'Petrol + CNG' });
  const found = (await visitor.get('/api/public/cars?fuelType=CNG')).json.cars;
  assert.deepEqual(found.map((item) => item.id), [car.id]);
});

test('photos: upload, order, serve, delete', async () => {
  const car = await addCar({ model: 'Creta' });
  const result = await upload(car.id, [['a.png', PNG], ['b.png', PNG]]);
  assert.equal(result.status, 200, result.text);
  const [first, second] = result.json.images;
  assert.equal(first.width, 640);

  const photo = await fetch(server.url + first.url);
  assert.equal(photo.headers.get('Content-Type'), 'image/png');
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), PNG);

  assert.equal((await admin.post(`/api/admin/cars/${car.id}/images/${second.id}/primary`)).status, 200);
  const reread = (await visitor.get(`/api/public/cars/${car.slug}`)).json.car;
  assert.deepEqual(reread.images.map((image) => image.id), [second.id, first.id]);

  assert.equal((await admin.delete(`/api/admin/images/${first.id}`)).status, 200);
  assert.equal((await fetch(server.url + first.url)).status, 404);
  assert.equal((await admin.delete(`/api/admin/cars/${car.id}`)).status, 200);
  assert.deepEqual(await storedFiles(), []);
});

test('one bad photo stops the whole upload', async () => {
  const car = await addCar({ model: 'Venue' });
  const result = await upload(car.id, [['good.png', PNG], ['bad.png', Buffer.from('not an image')]]);
  assert.equal(result.status, 400);
  assert.match(result.json.error, /bad\.png/);
  assert.deepEqual(await storedFiles(), []);
});

test('settings are checked before saving', async () => {
  const { settings } = (await admin.get('/api/admin/settings')).json;
  const save = (patch) => admin.put('/api/admin/settings', { ...settings, ...patch });
  assert.equal((await save({ whatsapp: 'call me' })).json.fields.whatsapp !== undefined, true);
  assert.equal((await save({ phone: 'none' })).status, 400);
  assert.equal((await save({ seo: { ...settings.seo, ogImage: 'https://elsewhere.example/x.jpg' } })).status, 400);
  const saved = await save({ whatsapp: '+91 90453 35732', tagline: 'New tagline' });
  assert.equal(saved.status, 200, saved.text);
  assert.equal(saved.json.settings.whatsapp, '919045335732');
  assert.equal((await visitor.get('/api/public/bootstrap')).json.settings.tagline, 'New tagline');
});

test('services can be added, edited and removed', async () => {
  assert.equal((await admin.get('/api/admin/services')).json.services.length, 4);
  const added = await admin.post('/api/admin/services', { title: 'Car wash', imageUrl: '/img/breakdown.jpg' });
  assert.equal(added.status, 201, added.text);
  const { id } = added.json.service;
  assert.equal((await admin.put(`/api/admin/services/${id}`, { title: 'Wash', visible: false })).status, 200);
  assert.equal((await visitor.get('/api/public/bootstrap')).json.services.length, 4);
  assert.equal((await admin.delete(`/api/admin/services/${id}`)).status, 200);
});

test('clicks are counted only against real cars', async () => {
  assert.ok((await visitor.post('/api/public/events', { type: 'call', car: 'no-such-car' })).status < 300);
  assert.equal((await visitor.post('/api/public/events', { type: 'nonsense' })).status, 400);
  assert.equal((await admin.get('/api/admin/overview')).json.engagement.calls, 1);
});

test('data survives a restart', async () => {
  const before = (await admin.get('/api/admin/cars')).json.cars.length;
  await server.restart();
  assert.equal((await admin.get('/api/admin/cars')).json.cars.length, before);
  assert.ok(before > 0);
});
