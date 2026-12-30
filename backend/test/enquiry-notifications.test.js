import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createEnquiryRouter } from '../src/routes/enquiries.js';
import { startTestServer } from '../test-support/server.js';

const enquiry = {
  name: 'Example Customer',
  email: 'customer@example.com',
  subject: 'Product question',
  message: 'Please contact me.'
};

async function withEmailEnvironment(values, fetchImplementation, callback) {
  const keys = Object.keys(values);
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  const previousFetch = globalThis.fetch;
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  globalThis.fetch = (...args) => (
    String(args[0]) === 'https://api.resend.com/emails'
      ? fetchImplementation(...args)
      : previousFetch(...args)
  );

  try {
    return await callback();
  } finally {
    globalThis.fetch = previousFetch;
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

async function postEnquiry({ origin, businessOriginMap = {}, body = enquiry, sendNotification } = {}) {
  const writes = { saved: [], statuses: [] };
  const router = createEnquiryRouter({
    businessOriginMap,
    enquiryLimiter: (req, res, next) => next(),
    createEnquiry: async (input) => {
      writes.saved.push(input);
      return 'saved-enquiry-id';
    },
    sendEnquiryNotification: sendNotification,
    setEnquiryNotificationStatus: async (id, status, errorCode) => {
      writes.statuses.push({ id, status, errorCode });
    }
  });
  const app = express();
  app.use(express.json());
  app.use('/api/enquiries', router);
  const server = await startTestServer(app);

  try {
    const response = await fetch(new URL('/api/enquiries', server.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(origin ? { Origin: origin } : {})
      },
      body: JSON.stringify(body)
    });
    return { status: response.status, body: await response.json(), writes };
  } finally {
    await server.close();
  }
}

test('missing notification recipient preserves the enquiry and records the recipient error', async () => {
  let providerCalls = 0;
  await withEmailEnvironment({
    ADMIN_NOTIFICATION_EMAIL: '',
    EMAIL_SERVICE_API_KEY: 'test-resend-key',
    EMAIL_FROM: 'ORBIT <notifications@example.com>'
  }, async () => {
    providerCalls += 1;
    throw new Error('Resend should not be called without a recipient.');
  }, async () => {
    const result = await postEnquiry();
    assert.equal(result.status, 201);
    assert.equal(result.body.notificationSent, false);
    assert.deepEqual(result.writes.saved, [enquiry]);
    assert.deepEqual(result.writes.statuses, [{
      id: 'saved-enquiry-id',
      status: 'failed',
      errorCode: 'email/no-recipient'
    }]);
    assert.equal(providerCalls, 0);
  });
});

test('successful Resend delivery records a sent status', async () => {
  let request;
  await withEmailEnvironment({
    ADMIN_NOTIFICATION_EMAIL: ' enquiries@example.com ',
    EMAIL_SERVICE_API_KEY: 'test-resend-key',
    EMAIL_FROM: 'ORBIT <notifications@example.com>'
  }, async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ id: 'resend-message-id' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }, async () => {
    const result = await postEnquiry();
    assert.equal(result.status, 201);
    assert.equal(result.body.notificationSent, true);
    assert.deepEqual(result.writes.saved, [enquiry]);
    assert.deepEqual(result.writes.statuses, [{
      id: 'saved-enquiry-id',
      status: 'sent',
      errorCode: undefined
    }]);
    assert.equal(request.url, 'https://api.resend.com/emails');
    assert.equal(request.options.headers.Authorization, 'Bearer test-resend-key');
    assert.deepEqual(JSON.parse(request.options.body), {
      from: 'ORBIT <notifications@example.com>',
      to: ['enquiries@example.com'],
      subject: 'New customer enquiry',
      html: '<h1>New customer enquiry</h1><p><strong>Name:</strong> Example Customer</p><p><strong>Email:</strong> customer@example.com</p><p><strong>Subject:</strong> Product question</p><p>Please contact me.</p>',
      text: 'New customer enquiry\nName: Example Customer\nEmail: customer@example.com\nSubject: Product question\n\nPlease contact me.',
      reply_to: 'customer@example.com'
    });
  });
});

test('Resend delivery failure preserves the enquiry and records the provider error', async () => {
  await withEmailEnvironment({
    ADMIN_NOTIFICATION_EMAIL: 'enquiries@example.com',
    EMAIL_SERVICE_API_KEY: 'test-resend-key',
    EMAIL_FROM: 'ORBIT <notifications@example.com>'
  }, async () => new Response('{}', { status: 503 }), async () => {
    const result = await postEnquiry();
    assert.equal(result.status, 201);
    assert.equal(result.body.notificationSent, false);
    assert.deepEqual(result.writes.saved, [enquiry]);
    assert.deepEqual(result.writes.statuses, [{
      id: 'saved-enquiry-id',
      status: 'failed',
      errorCode: 'email/provider-error'
    }]);
  });
});

test('a configured Profile origin associates its registered business ID with the enquiry', async () => {
  const businessId = 'registered-profile-business-id';
  const result = await postEnquiry({
    origin: 'https://cleophusprofile.web.app',
    businessOriginMap: { 'https://cleophusprofile.web.app': businessId },
    sendNotification: async () => {}
  });

  assert.equal(result.status, 201);
  assert.deepEqual(result.writes.saved, [{ ...enquiry, businessId }]);
  assert.deepEqual(result.body, { enquiryId: 'saved-enquiry-id', notificationSent: true });
});

test('an unknown origin leaves the enquiry unmapped', async () => {
  const result = await postEnquiry({
    origin: 'https://unmapped.example',
    businessOriginMap: { 'https://cleophusprofile.web.app': 'registered-profile-business-id' },
    sendNotification: async () => {}
  });

  assert.equal(result.status, 201);
  assert.deepEqual(result.writes.saved, [enquiry]);
});

test('a public request cannot spoof an enquiry business ID', async () => {
  const result = await postEnquiry({
    origin: 'https://cleophusprofile.web.app',
    businessOriginMap: { 'https://cleophusprofile.web.app': 'registered-profile-business-id' },
    body: { ...enquiry, businessId: 'attacker-selected-id' },
    sendNotification: async () => {}
  });

  assert.equal(result.status, 400);
  assert.deepEqual(result.writes.saved, []);
});
