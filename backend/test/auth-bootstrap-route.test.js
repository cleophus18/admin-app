import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from '../test-support/server.js';

process.env.INITIAL_SUPER_ADMIN_SETUP_KEY = 's'.repeat(32);
const { default: app } = await import('../src/app.js');

async function submitBootstrap(body) {
  const server = await startTestServer(app);
  try {
    const response = await fetch(new URL('/api/auth/bootstrap', server.baseUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    await response.arrayBuffer();
    return { status: response.status };
  } finally {
    await server.close();
  }
}

test('bootstrap endpoint requires the configured one-time key', async () => {
  const configuredKey = process.env.INITIAL_SUPER_ADMIN_SETUP_KEY;
  const input = {
    setupKey: 'incorrect',
    email: 'admin@example.com',
    displayName: 'First Admin',
    password: 'a-strong-password'
  };
  try {
    const rejected = await submitBootstrap(input);
    assert.equal(rejected.status, 403);

    process.env.INITIAL_SUPER_ADMIN_SETUP_KEY = '';
    const disabled = await submitBootstrap(input);
    assert.equal(disabled.status, 503);
  } finally {
    process.env.INITIAL_SUPER_ADMIN_SETUP_KEY = configuredKey;
  }
});
