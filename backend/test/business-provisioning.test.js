import test from 'node:test';
import assert from 'node:assert/strict';
import { createBusiness } from '../src/services/businesses.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

const businessInput = {
  name: 'Example Business',
  description: 'Example description',
  category: 'Services',
  websiteUrl: 'https://example.com',
  branding: { logoUrl: '' },
  features: ['Bookings'],
  admin: {
    email: 'admin@example.com',
    displayName: 'Business Admin',
    temporaryPassword: 'a-strong-temporary-password'
  }
};

function createFakeServices(options = {}) {
  const users = new Map();
  const documents = new Map();
  const calls = { authCreates: 0, authDeletes: 0, batchCommits: 0, order: [] };
  const auth = {
    async createUser(input) {
      calls.authCreates += 1;
      calls.order.push('auth.create');
      if (options.authCreateError) throw options.authCreateError;
      const user = { uid: input.uid, email: input.email };
      users.set(user.uid, user);
      if (options.authCreateAfterCreationError) throw options.authCreateAfterCreationError;
      return user;
    },
    async deleteUser(uid) {
      calls.authDeletes += 1;
      users.delete(uid);
    }
  };
  const firestore = {
    collection(name) {
      return {
        doc(id) {
          return { collection: name, id };
        }
      };
    },
    batch() {
      const batchNumber = calls.batchCommits + 1;
      const writes = [];
      return {
        create(reference, value) {
          if (batchNumber === 1 && options.createErrorFor === reference.collection) {
            throw options.createError;
          }
          writes.push({ type: 'create', reference, value });
        },
        delete(reference) {
          writes.push({ type: 'delete', reference });
        },
        async commit() {
          calls.batchCommits += 1;
          calls.order.push('firestore.commit');
          const shouldFailInitialCommit = batchNumber === 1 && options.commitError;
          if (!shouldFailInitialCommit || options.applyBeforeCommitError) {
            for (const write of writes) {
              const key = `${write.reference.collection}/${write.reference.id}`;
              if (write.type === 'delete') documents.delete(key);
              else documents.set(key, write.value);
            }
          }
          if (shouldFailInitialCommit) throw options.commitError;
        }
      };
    }
  };
  return { auth, firestore, users, documents, calls };
}

function createBusinessWith(services, overrides = {}) {
  return createBusiness(businessInput, 'creator-uid', {
    auth: services.auth,
    firestore: services.firestore,
    businessId: 'business-id',
    administratorUid: 'new-admin-uid',
    createIntegrationSecret: () => 'integration-secret',
    encryptSecret: (secret) => `encrypted:${secret}`,
    serverTimestamp: () => 'server-time',
    ...overrides
  });
}

test('business registration creates the Auth user, business, and administrator profile', async () => {
  const services = createFakeServices();
  const result = await createBusinessWith(services);

  assert.equal(services.users.has('new-admin-uid'), true);
  assert.deepEqual([...services.documents.keys()].sort(), [
    'businesses/business-id',
    'userProfiles/new-admin-uid'
  ]);
  assert.equal(services.documents.get('businesses/business-id').integration.secret, 'encrypted:integration-secret');
  assert.deepEqual(services.documents.get('userProfiles/new-admin-uid'), {
    uid: 'new-admin-uid',
    email: businessInput.admin.email,
    displayName: businessInput.admin.displayName,
    role: 'business_admin',
    status: 'active',
    businessId: 'business-id',
    createdAt: 'server-time',
    updatedAt: 'server-time'
  });
  assert.equal(result.administrator.uid, 'new-admin-uid');
  assert.equal(result.integrationSecret, 'integration-secret');
  assert.deepEqual(result.business.integration, { status: 'pending' });
  assert.deepEqual(services.calls.order, ['firestore.commit', 'auth.create']);
});

for (const [label, key] of [['missing', undefined], ['malformed', 'not-a-64-character-hex-key']]) {
  test(`${label} integration encryption key fails before Firebase Auth user creation`, async () => {
    const previousKey = process.env.INTEGRATION_ENCRYPTION_KEY;
    if (key === undefined) delete process.env.INTEGRATION_ENCRYPTION_KEY;
    else process.env.INTEGRATION_ENCRYPTION_KEY = key;
    const services = createFakeServices();

    try {
      await assert.rejects(
        createBusinessWith(services, { encryptSecret: undefined }),
        /INTEGRATION_ENCRYPTION_KEY must be configured/
      );
    } finally {
      if (previousKey === undefined) delete process.env.INTEGRATION_ENCRYPTION_KEY;
      else process.env.INTEGRATION_ENCRYPTION_KEY = previousKey;
    }

    assert.equal(services.calls.authCreates, 0);
    assert.equal(services.users.size, 0);
    assert.equal(services.documents.size, 0);
  });
}

test('Firebase Auth user creation failures leave no Firestore documents', async () => {
  const failure = new Error('Firebase Auth unavailable.');
  const services = createFakeServices({ authCreateError: failure });

  await assert.rejects(createBusinessWith(services), (error) => error === failure);

  assert.equal(services.users.size, 0);
  assert.equal(services.documents.size, 0);
  assert.equal(services.calls.authDeletes, 1);
  assert.equal(services.calls.batchCommits, 2);
});

for (const stage of ['timestamp', 'business write', 'profile write', 'Firestore commit']) {
  test(`business registration compensates for a ${stage} failure`, async () => {
    const failure = new Error(`${stage} failed.`);
    const options = stage === 'business write'
      ? { createErrorFor: 'businesses', createError: failure }
      : stage === 'profile write'
        ? { createErrorFor: 'userProfiles', createError: failure }
        : stage === 'Firestore commit'
          ? { commitError: failure, applyBeforeCommitError: true }
          : {};
    const services = createFakeServices(options);
    const overrides = stage === 'timestamp'
      ? { serverTimestamp: () => { throw failure; } }
      : {};

    await assert.rejects(createBusinessWith(services, overrides), (error) => error === failure);

    assert.equal(services.users.size, 0);
    assert.equal(services.documents.size, 0);
    assert.equal(services.calls.authDeletes, 0);
    assert.equal(services.calls.batchCommits, stage === 'Firestore commit' ? 2 : 1);
  });
}

test('an ambiguous Firebase Auth creation failure removes the user and Firestore records', async () => {
  const originalError = new Error('Firebase Auth creation response was lost.');
  const services = createFakeServices({
    authCreateAfterCreationError: originalError
  });

  await assert.rejects(createBusinessWith(services), (error) => error === originalError);

  assert.equal(services.users.size, 0);
  assert.equal(services.documents.size, 0);
  assert.equal(services.calls.batchCommits, 2);
  assert.equal(services.calls.authDeletes, 1);
});

test('server error logs retain diagnostics but redact credentials and keep the generic response', () => {
  const password = 'private-test-password';
  const token = 'eyJhbGciOi.test-token-payload.test-signature';
  const apiKey = 'test-provider-api-key-secret';
  const privateKey = '-----BEGIN PRIVATE KEY-----\nprivate-test-key-material\n-----END PRIVATE KEY-----';
  const previousApiKey = process.env.EMAIL_SERVICE_API_KEY;
  const previousPrivateKey = process.env.FIREBASE_PRIVATE_KEY;
  process.env.EMAIL_SERVICE_API_KEY = apiKey;
  process.env.FIREBASE_PRIVATE_KEY = privateKey;
  const error = new Error(`Firestore failure for password=${password}; Bearer ${token}; apiKey=${apiKey}; key=${privateKey}`);
  const req = {
    method: 'POST',
    path: '/api/businesses',
    body: { admin: { temporaryPassword: password } },
    headers: { authorization: `Bearer ${token}` },
    get(name) {
      return name.toLowerCase() === 'authorization' ? this.headers.authorization : undefined;
    }
  };
  const response = {
    statusCode: undefined,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    headersSent: false
  };
  const previousConsoleError = console.error;
  let logged;
  console.error = (...args) => { logged = args; };

  try {
    errorHandler(error, req, response, () => assert.fail('next should not be called'));
  } finally {
    console.error = previousConsoleError;
    if (previousApiKey === undefined) delete process.env.EMAIL_SERVICE_API_KEY;
    else process.env.EMAIL_SERVICE_API_KEY = previousApiKey;
    if (previousPrivateKey === undefined) delete process.env.FIREBASE_PRIVATE_KEY;
    else process.env.FIREBASE_PRIVATE_KEY = previousPrivateKey;
  }

  const serializedLog = JSON.stringify(logged);
  assert.equal(serializedLog.includes(password), false);
  assert.equal(serializedLog.includes(token), false);
  assert.equal(serializedLog.includes(apiKey), false);
  assert.equal(serializedLog.includes(privateKey), false);
  assert.match(serializedLog, /Firestore failure/);
  assert.match(serializedLog, /stack/);
  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.body, { error: 'An unexpected server error occurred.' });
});
