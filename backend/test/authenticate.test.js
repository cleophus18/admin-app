import test from 'node:test';
import assert from 'node:assert/strict';
import { authenticate } from '../src/middleware/authenticate.js';

function createRequest(profile, token = 'firebase-id-token') {
  return {
    user: undefined,
    get(name) {
      return name.toLowerCase() === 'authorization' ? `Bearer ${token}` : undefined;
    },
    auth: {
      async verifyIdToken(value) {
        assert.equal(value, token);
        return { uid: 'user-123', email: 'admin@example.com' };
      }
    },
    firestore: {
      collection(name) {
        assert.equal(name, 'userProfiles');
        return {
          doc(uid) {
            assert.equal(uid, 'user-123');
            return {
              async get() {
                return {
                  exists: profile !== null,
                  data: () => profile
                };
              }
            };
          }
        };
      }
    }
  };
}

function createResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test('Firebase users without an administrator profile cannot use the API', async () => {
  const req = createRequest(null);
  const res = createResponse();
  let continued = false;

  await authenticate(req, res, () => { continued = true; }, {
    auth: req.auth,
    firestore: req.firestore
  });

  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.body, { error: 'Account is not provisioned.' });
  assert.equal(continued, false);
});

test('inactive and unrecognized profiles cannot use the API', async () => {
  for (const profile of [
    { status: 'inactive', role: 'super_admin' },
    { status: 'active', role: 'member' }
  ]) {
    const req = createRequest(profile);
    const res = createResponse();
    let continued = false;

    await authenticate(req, res, () => { continued = true; }, {
      auth: req.auth,
      firestore: req.firestore
    });

    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.body, { error: 'Account is inactive or has no valid role.' });
    assert.equal(continued, false);
  }
});

test('active provisioned administrators continue with server-managed profile data', async () => {
  const req = createRequest({
    status: 'active',
    role: 'business_admin',
    businessId: 'business-abc'
  });
  const res = createResponse();
  let continued = false;

  await authenticate(req, res, () => { continued = true; }, {
    auth: req.auth,
    firestore: req.firestore
  });

  assert.equal(continued, true);
  assert.deepEqual(req.user, {
    uid: 'user-123',
    email: 'admin@example.com',
    status: 'active',
    role: 'business_admin',
    businessId: 'business-abc'
  });
});
