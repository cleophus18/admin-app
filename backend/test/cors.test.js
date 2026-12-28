import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from '../test-support/server.js';

process.env.FRONTEND_ORIGIN = 'http://localhost:5173,https://cleophusprofile.web.app';
process.env.FRONTEND_URL = 'https://orbit-platform-2026.web.app';
const { default: app } = await import('../src/app.js');

async function requestPreflight(origin, path = '/api/enquiries') {
  const server = await startTestServer(app);
  try {
    return await fetch(new URL(path, server.baseUrl), {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type,authorization'
      }
    });
  } finally {
    await server.close();
  }
}

test('CORS allows existing production and development origins plus the Profile website', async () => {
  for (const origin of [
    'https://orbit-platform-2026.web.app',
    'http://localhost:5173',
    'https://cleophusprofile.web.app'
  ]) {
    const response = await requestPreflight(origin);
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.match(response.headers.get('access-control-allow-headers'), /content-type/i);
    assert.match(response.headers.get('access-control-allow-headers'), /authorization/i);
    assert.match(response.headers.get('access-control-allow-methods'), /POST/i);
  }
});

test('CORS does not allow unconfigured origins', async () => {
  const response = await requestPreflight('https://untrusted.example', '/api/enquiries');
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.equal(response.headers.get('access-control-allow-headers'), null);
  assert.equal(response.headers.get('access-control-allow-methods'), null);
});

test('CORS headers are present on successful and error responses', async () => {
  const server = await startTestServer(app);
  try {
    const success = await fetch(new URL('/api/health', server.baseUrl), {
      headers: { Origin: 'https://cleophusprofile.web.app' }
    });
    assert.equal(success.status, 200);
    assert.equal(success.headers.get('access-control-allow-origin'), 'https://cleophusprofile.web.app');

    const error = await fetch(new URL('/api/enquiries', server.baseUrl), {
      method: 'POST',
      headers: {
        Origin: 'https://cleophusprofile.web.app',
        'Content-Type': 'application/json'
      },
      body: '{invalid json'
    });
    assert.equal(error.status, 400);
    assert.equal(error.headers.get('access-control-allow-origin'), 'https://cleophusprofile.web.app');
  } finally {
    await server.close();
  }
});

test('health endpoint returns status with API security headers', async () => {
  const server = await startTestServer(app);
  try {
    const response = await fetch(new URL('/api/health', server.baseUrl));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN');
  } finally {
    await server.close();
  }
});
