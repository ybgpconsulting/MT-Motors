import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { EMAIL, PASSWORD, SECRET, client, startServer } from './helpers.mjs';

let server;
let admin;
before(async () => {
  server = await startServer();
});
after(() => server.stop());

const withSecret = { 'X-Admin-Setup-Secret': SECRET };

test('setup needs the secret and works only once', async () => {
  const temporaryPassword = 'temporary first login password';
  const body = { email: EMAIL, password: temporaryPassword, confirmPassword: temporaryPassword };
  const visitor = client(server.url);
  assert.equal((await visitor.post('/api/admin/setup', body)).status, 403);
  assert.equal((await visitor.post('/api/admin/setup', { ...body, confirmPassword: 'x' }, withSecret)).status, 400);
  assert.equal((await visitor.get('/api/admin/session')).json.setupRequired, true);
  const setup = await visitor.post('/api/admin/setup', body, withSecret);
  assert.equal(setup.status, 200);
  admin = visitor;
  assert.equal((await admin.get('/api/admin/session')).json.admin.mustChangePassword, true);
  assert.equal((await admin.get('/api/admin/overview')).status, 403);
  assert.equal(
    (
      await admin.post('/api/admin/password', {
        currentPassword: temporaryPassword,
        password: temporaryPassword,
        confirmPassword: temporaryPassword,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await admin.post('/api/admin/password', {
        currentPassword: temporaryPassword,
        password: PASSWORD,
        confirmPassword: PASSWORD,
      })
    ).status,
    200,
  );
  assert.equal((await admin.get('/api/admin/session')).json.admin.mustChangePassword, false);
  assert.equal((await admin.get('/api/admin/overview')).status, 200);
  assert.equal((await client(server.url).post('/api/admin/login', { email: EMAIL, password: temporaryPassword })).status, 401);
  assert.equal((await visitor.post('/api/admin/setup', body, withSecret)).status, 403);
  assert.equal((await visitor.get('/api/admin/session')).json.setupRequired, false);
});

test('dashboard data needs a session', async () => {
  for (const path of ['me', 'overview', 'cars', 'services', 'reviews', 'settings']) {
    assert.equal((await client(server.url).get(`/api/admin/${path}`)).status, 401, path);
    assert.equal((await admin.get(`/api/admin/${path}`)).status, 200, path);
  }
});

test('signing out ends the session on the server', async () => {
  const device = client(server.url);
  assert.equal((await device.post('/api/admin/login', { email: EMAIL, password: PASSWORD })).status, 200);
  const stolen = device.cookie;
  assert.equal((await device.post('/api/admin/logout')).status, 200);
  device.cookie = stolen;
  assert.equal((await device.get('/api/admin/me')).status, 401);
});

test('other websites cannot change anything', async () => {
  const evil = { Origin: 'https://evil.example' };
  assert.equal((await admin.post('/api/admin/logout', {}, evil)).status, 403);
  assert.equal((await admin.put('/api/admin/settings', {}, evil)).status, 403);
  assert.equal((await admin.delete('/api/admin/services/svc_repairs', evil)).status, 403);
  assert.equal((await admin.post('/api/public/events', { type: 'call' }, evil)).status, 403);
  assert.equal((await admin.get('/api/admin/me')).status, 200);
});

test('changing the password signs out other devices', async () => {
  const other = client(server.url);
  await other.post('/api/admin/login', { email: EMAIL, password: PASSWORD });
  const next = 'another long password';
  const change = (currentPassword) =>
    admin.post('/api/admin/password', { currentPassword, password: next, confirmPassword: next });
  assert.equal((await change('wrong')).status, 400);
  assert.equal((await change(PASSWORD)).status, 200);
  assert.equal((await admin.get('/api/admin/me')).status, 200);
  assert.equal((await other.get('/api/admin/me')).status, 401);
});

test('a forgotten password can be reset with the setup secret', async () => {
  const visitor = client(server.url);
  const temporaryPassword = 'temporary recovery password';
  const body = { email: EMAIL, password: temporaryPassword, confirmPassword: temporaryPassword };
  assert.equal((await visitor.post('/api/admin/reset-password', body, { 'X-Admin-Setup-Secret': 'no' })).status, 403);
  assert.equal((await visitor.post('/api/admin/reset-password', body, withSecret)).status, 200);
  assert.equal((await visitor.get('/api/admin/session')).json.admin.mustChangePassword, true);
  assert.equal((await visitor.get('/api/admin/overview')).status, 403);
  assert.equal(
    (
      await visitor.post('/api/admin/password', {
        currentPassword: temporaryPassword,
        password: temporaryPassword,
        confirmPassword: temporaryPassword,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await visitor.post('/api/admin/password', {
        currentPassword: temporaryPassword,
        password: PASSWORD,
        confirmPassword: PASSWORD,
      })
    ).status,
    200,
  );
  assert.equal((await visitor.get('/api/admin/overview')).status, 200);
});

test('password guessing is limited, even in parallel', async () => {
  const guess = () => client(server.url).post('/api/admin/login', { email: 'someone@example.test', password: 'guess' });
  const statuses = (await Promise.all(Array.from({ length: 12 }, guess))).map((result) => result.status);
  assert.equal(statuses.filter((status) => status === 401).length, 8);
  assert.equal(statuses.filter((status) => status === 429).length, 4);
});
