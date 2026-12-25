import { McpServer, WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
import { Hono } from 'hono';
import { z } from 'zod';
import type { Car, CarListResponse } from '../shared/types';
import { publicApi } from './api';
import type { AppEnv, Env } from './env';

const SERVER_NAME = 'in.mtmotorsbpt/vehicle-inventory';
const SERVER_VERSION = '2.0.0';
const SERVER_DESCRIPTION = 'Read-only search and details for MT Motors public vehicle listings.';
const ALLOWED_HOSTS = ['mtmotorsbpt.in', 'www.mtmotorsbpt.in', 'localhost', '127.0.0.1', '[::1]'];

export const mcpApi = new Hono<AppEnv>();

mcpApi.use('*', async (c, next) => {
  const host = c.req.header('host');
  const origin = c.req.header('origin');
  let hostName = '';
  let originName = '';
  try {
    hostName = new URL(`http://${host ?? ''}`).hostname.toLowerCase();
    if (origin) {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.origin !== origin) return c.json({ error: 'Invalid origin' }, 403);
      originName = parsedOrigin.hostname.toLowerCase();
    }
  } catch {
    return c.json({ error: 'Invalid host or origin' }, 403);
  }
  if (!ALLOWED_HOSTS.includes(hostName) || (origin && !ALLOWED_HOSTS.includes(originName))) {
    return c.json({ error: 'Forbidden' }, 403);
  }
  await next();
});

mcpApi.use('*', async (c, next) => {
  const mediaType = (c.req.header('content-type') ?? '').split(';', 1)[0].trim().toLowerCase();
  if (c.req.method !== 'POST' || mediaType !== 'application/json') {
    return next();
  }

  const maxBytes = 64 * 1024;
  const length = Number(c.req.header('content-length'));
  if (Number.isFinite(length) && length > maxBytes) {
    return c.json({ jsonrpc: '2.0', error: { code: -32000, message: 'Request body too large.' }, id: null }, 413);
  }

  const stream = c.req.raw.clone().body;
  if (!stream) return c.json({ jsonrpc: '2.0', error: { code: -32700, message: 'Parse error.' }, id: null }, 400);
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return c.json({ jsonrpc: '2.0', error: { code: -32000, message: 'Request body too large.' }, id: null }, 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    c.set('parsedBody', JSON.parse(new TextDecoder().decode(bytes)));
  } catch (error) {
    if (error instanceof SyntaxError) {
      return c.json({ jsonrpc: '2.0', error: { code: -32700, message: 'Parse error.' }, id: null }, 400);
    }
    throw error;
  }
  await next();
});

export function mcpServerCard(siteUrl: string) {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: SERVER_NAME,
    version: SERVER_VERSION,
    description: SERVER_DESCRIPTION,
    title: 'MT Motors Vehicle Inventory',
    websiteUrl: siteUrl,
    remotes: [{ type: 'streamable-http', url: `${siteUrl}/mcp` }],
  };
}

export function legacyMcpServerCard(siteUrl: string) {
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    description: SERVER_DESCRIPTION,
    endpoint: `${siteUrl}/mcp`,
    capabilities: {
      tools: ['search_cars', 'get_car_details'],
    },
  };
}

function publicCar(car: Car, siteUrl: string) {
  return {
    name: [car.make, car.model, car.variant].filter(Boolean).join(' '),
    url: `${siteUrl}/cars/${car.slug}`,
    status: car.status,
    year: car.registrationYear ?? car.manufacturingYear,
    price: car.price,
    priceNegotiable: car.priceNegotiable,
    fuelType: car.fuelType,
    transmission: car.transmission,
    kilometers: car.kilometers,
    ownership: car.ownership,
    condition: car.condition,
    location: car.location,
    description: car.description,
    images: car.images.map(({ url, alt }) => ({ url, alt })),
  };
}

function textResult(value: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
  };
}

function createMcpServer(env: Env, siteUrl: string): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });

  server.registerTool(
    'search_cars',
    {
      title: 'Search MT Motors vehicle inventory',
      description: 'Search public available and reserved MT Motors vehicle listings by keyword and vehicle filters.',
      inputSchema: z.object({
        query: z.string().trim().max(120).optional().describe('Words to match against make, model, variant, or description.'),
        make: z.string().trim().max(80).optional(),
        model: z.string().trim().max(80).optional(),
        minPrice: z.number().positive().optional(),
        maxPrice: z.number().positive().optional(),
        minYear: z.number().int().min(1901).max(2100).optional(),
        maxYear: z.number().int().min(1901).max(2100).optional(),
        maxKm: z.number().positive().optional(),
        fuelType: z.string().trim().max(40).optional(),
        transmission: z.string().trim().max(40).optional(),
        bodyType: z.string().trim().max(60).optional(),
        sort: z.enum(['newest', 'price-asc', 'price-desc', 'year-desc', 'km-asc']).optional(),
        page: z.number().int().min(1).max(10).optional(),
        perPage: z.number().int().min(1).max(50).optional(),
      }),
    },
    async (input) => {
      const params = new URLSearchParams({
        status: 'available,reserved',
        page: String(input.page ?? 1),
        perPage: String(input.perPage ?? 12),
      });
      const filters: [keyof typeof input, string][] = [
        ['query', 'q'],
        ['make', 'make'],
        ['model', 'model'],
        ['minPrice', 'minPrice'],
        ['maxPrice', 'maxPrice'],
        ['minYear', 'minYear'],
        ['maxYear', 'maxYear'],
        ['maxKm', 'maxKm'],
        ['fuelType', 'fuelType'],
        ['transmission', 'transmission'],
        ['bodyType', 'bodyType'],
        ['sort', 'sort'],
      ];
      for (const [field, parameter] of filters) {
        const value = input[field];
        if (value !== undefined) params.set(parameter, String(value));
      }

      const response = await publicApi.request(`/cars?${params}`, {}, env);
      if (!response.ok) throw new Error(`Public inventory search failed with HTTP ${response.status}.`);
      const result = (await response.json()) as CarListResponse;
      return textResult({
        total: result.total,
        page: result.page,
        perPage: result.perPage,
        cars: result.cars.map((car) => publicCar(car, siteUrl)),
        note: 'Availability and prices may change; contact MT Motors to confirm current details.',
      });
    },
  );

  server.registerTool(
    'get_car_details',
    {
      title: 'Get public vehicle details',
      description: 'Retrieve the public details for a vehicle listing using its listing slug.',
      inputSchema: z.object({
        slug: z.string().trim().min(1).max(100).describe('The slug from the vehicle listing URL.'),
      }),
    },
    async ({ slug }) => {
      const response = await publicApi.request(`/cars/${encodeURIComponent(slug)}`, {}, env);
      if (response.status === 404) {
        return {
          content: [{ type: 'text' as const, text: 'No public vehicle listing was found for that slug.' }],
          isError: true,
        };
      }
      if (!response.ok) throw new Error(`Public vehicle lookup failed with HTTP ${response.status}.`);
      const result = (await response.json()) as { car: Car };
      if (result.car.status === 'inactive' || (result.car.status === 'sold' && !result.car.showInSoldGallery)) {
        return {
          content: [{ type: 'text' as const, text: 'No public vehicle listing was found for that slug.' }],
          isError: true,
        };
      }
      return textResult({
        car: publicCar(result.car, siteUrl),
        note: 'Availability and prices may change; contact MT Motors to confirm current details.',
      });
    },
  );

  return server;
}

mcpApi.get('/server-card', (c) => {
  c.header('Cache-Control', 'public, max-age=3600');
  return c.body(JSON.stringify(mcpServerCard(c.env.siteUrl || new URL(c.req.url).origin)), 200, {
    'Content-Type': 'application/mcp-server-card+json; charset=utf-8',
  });
});

mcpApi.all('/', async (c) => {
  const origin = c.env.siteUrl || new URL(c.req.url).origin;
  const server = createMcpServer(c.env, origin);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  return transport.handleRequest(c.req.raw, { parsedBody: c.get('parsedBody') });
});
