import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { LATEST_PROTOCOL_VERSION } from '@modelcontextprotocol/server';
import { client, createAdmin, startServer } from './helpers.mjs';

let server;
let admin;
let visitor;

before(async () => {
  server = await startServer();
  admin = await createAdmin(server.url);
  visitor = client(server.url);
});

after(() => server.stop());

const addCar = async (fields) =>
  (await admin.post('/api/admin/cars', { make: 'Maruti Suzuki', status: 'available', ...fields })).json.car;
const readMcpResponse = async (response) => {
  const text = await response.text();
  if ((response.headers.get('Content-Type') ?? '').includes('application/json')) return JSON.parse(text);
  const data = [...text.matchAll(/^data:\s*(.+)$/gm)].map((match) => JSON.parse(match[1]));
  assert.ok(data.length, `Expected JSON or SSE MCP response, received: ${text}`);
  return data[data.length - 1];
};

test('MCP cards advertise the live read-only vehicle tools', async () => {
  const legacy = await visitor.get('/.well-known/mcp/server-card.json');
  assert.equal(legacy.status, 200);
  assert.equal(legacy.json.endpoint, `${server.url}/mcp`);
  assert.deepEqual(legacy.json.capabilities.tools, ['search_cars', 'get_car_details']);

  const standardResponse = await visitor.get('/mcp/server-card');
  assert.equal(standardResponse.status, 200);
  assert.match(standardResponse.headers.get('Content-Type'), /application\/mcp-server-card\+json/);
  assert.equal(JSON.parse(standardResponse.text).remotes[0].url, `${server.url}/mcp`);

  const catalog = await visitor.get('/.well-known/ai-catalog.json');
  assert.equal(catalog.status, 200);
  assert.equal(catalog.json.entries[0].url, `${server.url}/mcp/server-card`);
});

test('MCP tools search public listings and return public vehicle details', async () => {
  const car = await addCar({ model: 'Baleno', variant: 'Delta', price: 650000 });

  const request = async (message, headers = {}) =>
    fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: {
        Origin: server.url,
        Accept: 'application/json, text/event-stream',
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(message),
    });
  const initialize = await request({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: LATEST_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'test-client', version: '1.0.0' },
    },
  });
  assert.equal(initialize.status, 200);
  const initialized = await readMcpResponse(initialize);
  const protocolVersion = initialized.result.protocolVersion;
  const protocolHeaders = { 'MCP-Protocol-Version': protocolVersion };

  const listed = await request(
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    protocolHeaders,
  );
  assert.equal(listed.status, 200);
  const tools = (await readMcpResponse(listed)).result.tools;
  assert.deepEqual(
    tools.map(({ name }) => name).sort(),
    ['get_car_details', 'search_cars'],
  );

  const search = await request(
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'search_cars', arguments: { query: 'Baleno' } } },
    protocolHeaders,
  );
  assert.equal(search.status, 200);
  const searchText = (await readMcpResponse(search)).result.content[0].text;
  assert.match(searchText, new RegExp(car.slug));
  assert.match(searchText, /650000/);

  const details = await request(
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'get_car_details', arguments: { slug: car.slug } } },
    protocolHeaders,
  );
  assert.equal(details.status, 200);
  assert.match((await readMcpResponse(details)).result.content[0].text, new RegExp(car.slug));
});

test('MCP rejects browser requests from untrusted origins', async () => {
  const response = await fetch(`${server.url}/mcp`, {
    method: 'POST',
    headers: {
      Origin: 'https://untrusted.example',
      Accept: 'application/json, text/event-stream',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  });
  assert.equal(response.status, 403);
});
