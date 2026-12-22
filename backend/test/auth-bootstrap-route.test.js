import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

process.env.INITIAL_SUPER_ADMIN_SETUP_KEY = 's'.repeat(32);
const { default: app } = await import('../src/app.js');

async function submitBootstrap(body) {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address();
    return await fetch(`http://127.0.0.1:${port}/api/auth/bootstrap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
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
