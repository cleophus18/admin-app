import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
const { default: app } = await import('../src/app.js');

async function requestPreflight(origin) {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address();
    return await fetch(`http://127.0.0.1:${port}/api/auth/me`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization'
      }
    });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('CORS allows the ORBIT production and configured local frontend origins', async () => {
  for (const origin of ['https://orbit-platform-2026.web.app', 'http://localhost:5173']) {
    const response = await requestPreflight(origin);
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.match(response.headers.get('access-control-allow-headers'), /authorization/i);
  }
});

test('CORS does not allow unconfigured origins', async () => {
  const response = await requestPreflight('https://untrusted.example');
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});
