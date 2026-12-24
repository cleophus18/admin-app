import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from '../test-support/server.js';

process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.FRONTEND_URL = 'https://orbit-platform-2026.web.app';
const { default: app } = await import('../src/app.js');

async function requestPreflight(origin) {
  const server = await startTestServer(app);
  try {
    return await fetch(new URL('/api/auth/me', server.baseUrl), {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization'
      }
    });
  } finally {
    await server.close();
  }
}

test('CORS allows the ORBIT production and configured local frontend origins', async () => {
  for (const origin of ['https://orbit-platform-2026.web.app', 'http://localhost:5173']) {
    const response = await requestPreflight(origin);
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.match(response.headers.get('access-control-allow-headers'), /authorization/i);
    assert.match(response.headers.get('access-control-allow-methods'), /GET/i);
  }
});

test('CORS does not allow unconfigured origins', async () => {
  const response = await requestPreflight('https://untrusted.example');
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.equal(response.headers.get('access-control-allow-headers'), null);
  assert.equal(response.headers.get('access-control-allow-methods'), null);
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
