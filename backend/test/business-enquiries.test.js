import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { authenticate } from '../src/middleware/authenticate.js';
import { requireBusinessAccess } from '../src/middleware/authorize.js';
import { createBusinessesRouter } from '../src/routes/businesses.js';
import { startTestServer } from '../test-support/server.js';

const businessId = 'business-profile';
const anotherBusinessId = 'business-other';

function createTestApp({ profile, documents = [], queryError } = {}) {
  const queryCalls = { where: [], orderBy: [], limit: [] };
  const firestore = {
    collection(name) {
      if (name === 'userProfiles') {
        return {
          doc(uid) {
            return {
              async get() {
                return {
                  exists: Boolean(profile) && uid === profile.uid,
                  data: () => profile
                };
              }
            };
          }
        };
      }

      if (name === 'businesses') {
        return {
          doc(id) {
            return {
              async get() {
                return {
                  exists: id === businessId,
                  data: () => ({ status: 'active' })
                };
              }
            };
          }
        };
      }

      assert.equal(name, 'contactEnquiries');
      const query = {
        where(field, operator, value) {
          queryCalls.where.push([field, operator, value]);
          return query;
        },
        orderBy(field, direction) {
          queryCalls.orderBy.push([field, direction]);
          return query;
        },
        limit(value) {
          queryCalls.limit.push(value);
          return query;
        },
        async get() {
          if (queryError) throw queryError;
          const businessFilter = queryCalls.where.at(-1)?.[2];
          return {
            docs: documents
              .filter((document) => document.data.businessId === businessFilter)
              .map((document) => ({
                id: document.id,
                data: () => document.data
              }))
          };
        }
      };
      return query;
    }
  };
  const auth = {
    async verifyIdToken(token) {
      if (token !== 'valid-test-token') throw new Error('Invalid test token.');
      return { uid: profile?.uid ?? 'unknown-user', email: profile?.email };
    }
  };
  const app = express();
  app.use(express.json());
  app.use('/api/businesses', createBusinessesRouter({
    authenticate: (req, res, next) => authenticate(req, res, next, { auth, firestore }),
    requireBusinessAccess: (req, res, next) => requireBusinessAccess(req, res, next, { firestore }),
    firestore
  }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    return res.status(500).json({ error: 'Request failed.' });
  });
  return { app, queryCalls };
}

async function getEnquiries(profile, options = {}) {
  const testApp = createTestApp({ profile, ...options });
  const server = await startTestServer(testApp.app);
  try {
    const response = await fetch(new URL(
      `/api/businesses/${encodeURIComponent(options.requestedBusinessId ?? businessId)}/enquiries${options.query ?? ''}`,
      server.baseUrl
    ), {
      headers: options.token === false
        ? {}
        : { Authorization: `Bearer ${options.token ?? 'valid-test-token'}` }
    });
    return { status: response.status, body: await response.json(), queryCalls: testApp.queryCalls };
  } finally {
    await server.close();
  }
}

function businessAdminProfile(id = businessId) {
  return {
    uid: 'business-admin-uid',
    email: 'admin@example.com',
    role: 'business_admin',
    status: 'active',
    businessId: id
  };
}

test('business enquiries endpoint requires authentication', async () => {
  const result = await getEnquiries(businessAdminProfile(), { token: false });

  assert.equal(result.status, 401);
  assert.deepEqual(result.body, { error: 'Authentication required.' });
  assert.deepEqual(result.queryCalls.where, []);
});

test('business administrators cannot read enquiries for another business', async () => {
  const result = await getEnquiries(businessAdminProfile(), {
    requestedBusinessId: anotherBusinessId,
    documents: [{ id: 'private-enquiry', data: { businessId: anotherBusinessId } }]
  });

  assert.equal(result.status, 403);
  assert.deepEqual(result.body, { error: 'You do not have access to this business.' });
  assert.deepEqual(result.queryCalls.where, []);
});

test('business enquiries query is scoped to the authorized business and ordered newest first', async () => {
  const documents = [
    {
      id: 'newest',
      data: {
        businessId,
        name: 'New Sender',
        email: 'new@example.com',
        subject: 'New question',
        message: 'Newest message',
        status: 'new',
        createdAt: '2026-12-30T12:00:00.000Z'
      }
    },
    {
      id: 'older',
      data: {
        businessId,
        name: 'Older Sender',
        email: 'older@example.com',
        subject: 'Old question',
        message: 'Older message',
        status: 'new',
        createdAt: '2026-12-29T12:00:00.000Z'
      }
    },
    {
      id: 'other-business',
      data: { businessId: anotherBusinessId, message: 'Must not be returned.' }
    }
  ];
  const result = await getEnquiries(businessAdminProfile(), { documents, query: '?limit=250' });

  assert.equal(result.status, 200);
  assert.deepEqual(result.body.enquiries.map((enquiry) => enquiry.id), ['newest', 'older']);
  assert.deepEqual(result.queryCalls.where, [['businessId', '==', businessId]]);
  assert.deepEqual(result.queryCalls.orderBy, [['createdAt', 'desc']]);
  assert.deepEqual(result.queryCalls.limit, [100]);
});

test('super admins can query a selected business under existing access rules', async () => {
  const result = await getEnquiries({
    uid: 'super-admin-uid',
    email: 'root@example.com',
    role: 'super_admin',
    status: 'active'
  }, {
    documents: [{ id: 'admin-visible', data: { businessId, subject: 'Selected business' } }]
  });

  assert.equal(result.status, 200);
  assert.equal(result.body.enquiries[0].id, 'admin-visible');
  assert.deepEqual(result.queryCalls.where, [['businessId', '==', businessId]]);
});

test('empty business enquiry query returns an empty list', async () => {
  const result = await getEnquiries(businessAdminProfile());

  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { enquiries: [] });
  assert.deepEqual(result.queryCalls.limit, [25]);
});

test('missing optional enquiry fields return safe defaults', async () => {
  const result = await getEnquiries(businessAdminProfile(), {
    documents: [{ id: 'partial-enquiry', data: { businessId } }]
  });

  assert.equal(result.status, 200);
  assert.deepEqual(result.body.enquiries, [{
    id: 'partial-enquiry',
    name: '',
    email: '',
    subject: '',
    message: '',
    status: 'new',
    createdAt: null
  }]);
});

test('Firestore query failures reach the server error handler', async () => {
  const result = await getEnquiries(businessAdminProfile(), { queryError: new Error('Firestore unavailable.') });

  assert.equal(result.status, 500);
  assert.deepEqual(result.body, { error: 'Request failed.' });
});
