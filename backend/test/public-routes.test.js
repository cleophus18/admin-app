import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from '../test-support/server.js';

const { default: app } = await import('../src/app.js');
const { sendEmail } = await import('../src/services/email.js');

async function postJson(path, body) {
  const server = await startTestServer(app);
  try {
    const response = await fetch(new URL(path, server.baseUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  } finally {
    await server.close();
  }
}

test('password reset validates email addresses without requiring authentication', async () => {
  const response = await postJson('/api/auth/password-reset', { email: 'not-an-email' });
  assert.equal(response.status, 400);
  assert.deepEqual(response.body, { error: 'Enter a valid email address.' });
});

test('contact enquiries reject missing or malformed fields before database access', async () => {
  const response = await postJson('/api/enquiries', {
    name: 'Example',
    email: 'invalid',
    subject: 'Help',
    message: ''
  });
  assert.equal(response.status, 400);
  assert.deepEqual(response.body, {
    error: 'Enter a valid name, email, subject, and enquiry message.'
  });
});

test('email delivery fails explicitly when backend provider settings are absent', async () => {
  const previousKey = process.env.EMAIL_SERVICE_API_KEY;
  const previousFrom = process.env.EMAIL_FROM;
  process.env.EMAIL_SERVICE_API_KEY = '';
  process.env.EMAIL_FROM = '';
  try {
    await assert.rejects(
      sendEmail({ to: 'recipient@example.com', subject: 'Test', html: '<p>Test</p>', text: 'Test' }),
      { code: 'email/not-configured' }
    );
  } finally {
    if (previousKey === undefined) delete process.env.EMAIL_SERVICE_API_KEY;
    else process.env.EMAIL_SERVICE_API_KEY = previousKey;
    if (previousFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = previousFrom;
  }
});
