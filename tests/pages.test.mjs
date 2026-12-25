import assert from 'node:assert/strict';
import http from 'node:http';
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

const addCar = async (fields) => (await admin.post('/api/admin/cars', { make: 'Maruti Suzuki', status: 'available', ...fields })).json.car;
const embedded = (html) => JSON.parse(/id="mt-data">([\s\S]*?)<\/script>/.exec(html)[1]);

test('every public page has its own title, description and content', async () => {
  const titles = new Set();
  for (const page of ['/', '/about', '/cars', '/sold', '/sell', '/services', '/contact', '/terms']) {
    const { status, text, headers } = await visitor.get(page);
    assert.equal(status, 200, page);
    titles.add(/<title>([^<]+)/.exec(text)[1]);
    assert.equal(text.match(/<meta name="description"/g).length, 1, page);
    assert.equal(text.match(/rel="canonical"/g).length, 1, page);
    assert.doesNotMatch(text, /<div id="root"><\/div>/, page);
    assert.ok(embedded(text).bootstrap.settings, page);
    assert.match(headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
    assert.equal(headers.get('X-Frame-Options'), 'DENY');
  }
  assert.equal(titles.size, 8);
});

test('car text cannot break or script the page', async () => {
  const car = await addCar({ model: 'Swift', description: "Costs $& and $' </script><script>alert(1)</script>" });
  const { text } = await visitor.get(`/cars/${car.slug}`);
  assert.equal(embedded(text).car.description, "Costs $& and $' </script><script>alert(1)</script>");
  assert.doesNotMatch(text, /<script>alert/);
  assert.equal(text.match(/<\/html>/g).length, 1);
});

test('hidden and missing cars stay out of search', async () => {
  const sold = await addCar({ model: 'Dzire', status: 'sold' });
  const shown = await addCar({ model: 'Alto', status: 'sold', showInSoldGallery: true });
  const draft = await addCar({ model: 'Ignis', status: 'inactive' });
  assert.match((await visitor.get(`/cars/${sold.slug}`)).text, /content="noindex/);
  assert.doesNotMatch((await visitor.get(`/cars/${shown.slug}`)).text, /content="noindex/);
  assert.equal((await visitor.get(`/cars/${draft.slug}`)).status, 404);
  assert.equal((await visitor.get('/cars/nope')).status, 404);
  assert.match((await visitor.get('/admin')).text, /content="noindex/);
  const sitemap = (await visitor.get('/sitemap.xml')).text;
  assert.ok(sitemap.includes(shown.slug));
  assert.ok(!sitemap.includes(sold.slug) && !sitemap.includes(draft.slug));
  assert.match(sitemap, /<loc>[^<]+\/terms<\/loc>/);
  const lastmods = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((match) => Date.parse(match[1]));
  assert.ok(lastmods.length > 0);
  assert.ok(Math.max(...lastmods) >= Date.now() - 180 * 24 * 60 * 60 * 1000);
  assert.match((await visitor.get('/')).text, /href="[^"]+\/terms"/);
  const robots = (await visitor.get('/robots.txt')).text;
  assert.match(robots, /Disallow: \/admin/);
  assert.match(robots, /Allow: \/api\/public\//);
});

test('files are served, and nothing outside the site folder is', async () => {
  const icon = await visitor.get('/icons/icon-192.png');
  assert.equal(icon.status, 200);
  assert.equal(icon.headers.get('Content-Type'), 'image/png');
  assert.equal((await visitor.get('/icons/icon-192.png', { 'If-None-Match': icon.headers.get('ETag') })).status, 304);
  const script = /src="(\/assets\/[^"]+)"/.exec((await visitor.get('/')).text)[1];
  const asset = await visitor.get(script);
  assert.match(asset.headers.get('Cache-Control'), /immutable/);
  assert.equal(asset.headers.get('Content-Encoding'), 'gzip');
  for (const path of ['/..%2f..%2fpackage.json', '/img/..%5c..%5c..%5cpackage.json', '/package.json', '/.env', '/img/missing.jpg']) {
    assert.equal((await visitor.get(path)).status, 404, path);
  }
  for (const path of ['/media/%', '/media/..%2fmt-motors.sqlite', '/media/%E0%A4%A.jpg', '/media/none.jpg']) {
    assert.equal((await visitor.get(path)).status, 404, path);
  }
});

test('one address per page', async () => {
  const slash = await visitor.get('/cars/?make=Tata');
  assert.equal(slash.status, 301);
  assert.equal(slash.headers.get('Location'), '/cars?make=Tata');
  const odd = await visitor.get('//evil.example/');
  assert.ok(!(odd.headers.get('Location') ?? '').startsWith('//'));
});

test('live address: HTTPS, no www, secure cookie', async () => {
  const live = await startServer({ SITE_URL: 'https://shop.example' });
  try {
    const request = (path, headers) =>
      new Promise((resolve, reject) => {
        http
          .get({ host: '127.0.0.1', port: live.port, path, headers }, (response) => {
            response.resume();
            resolve(response);
          })
          .on('error', reject);
      });
    const plain = await request('/cars', { Host: 'shop.example', 'X-Forwarded-Proto': 'http' });
    assert.equal(plain.statusCode, 301);
    assert.equal(plain.headers.location, 'https://shop.example/cars');
    const www = await request('/cars', { Host: 'www.shop.example', 'X-Forwarded-Proto': 'https' });
    assert.equal(www.headers.location, 'https://shop.example/cars');
    const secure = await request('/cars', { Host: 'shop.example', 'X-Forwarded-Proto': 'https' });
    assert.equal(secure.statusCode, 200);
    assert.ok(secure.headers['strict-transport-security']);

    const owner = client(live.url);
    const setup = await owner.post(
      '/api/admin/setup',
      { email: 'a@example.test', password: 'long enough password', confirmPassword: 'long enough password' },
      { 'X-Admin-Setup-Secret': 'test-setup-secret-0123456789', Origin: 'https://shop.example' },
    );
    assert.equal(setup.status, 200, setup.text);
    assert.match(setup.headers.get('Set-Cookie'), /Secure/);
    assert.match(setup.headers.get('Set-Cookie'), /HttpOnly/);
  } finally {
    await live.stop();
  }
});

test('social image uses the main photo', async () => {
  const car = await addCar({ model: 'Baleno' });
  const form = new FormData();
  form.append('files', new Blob([PNG]), 'a.png');
  await admin.post(`/api/admin/cars/${car.id}/images`, form);
  assert.match((await visitor.get(`/cars/${car.slug}`)).text, /og:image" content="http[^"]+\/media\/cars\//);
});
