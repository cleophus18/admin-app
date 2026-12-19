import test from 'node:test';
import assert from 'node:assert/strict';
import { requireBusinessAccess, requireSuperAdmin } from '../src/middleware/authorize.js';

function response() {
  return {
    statusCode: 200,
    body: null,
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

test('business administrators cannot request another business ID', async () => {
  const res = response();
  let continued = false;
  await requireBusinessAccess({
    user: { role: 'business_admin', businessId: 'business-a' },
    params: { businessId: 'business-b' }
  }, res, () => { continued = true; });

  assert.equal(res.statusCode, 403);
  assert.equal(continued, false);
});

test('super admins can select a business without tenant scoping', async () => {
  const res = response();
  let continued = false;
  await requireBusinessAccess({
    user: { role: 'super_admin' },
    params: { businessId: 'business-b' }
  }, res, () => { continued = true; });

  assert.equal(res.statusCode, 200);
  assert.equal(continued, true);
});

test('business administrators are denied super-admin operations', () => {
  const res = response();
  let continued = false;
  requireSuperAdmin({ user: { role: 'business_admin' } }, res, () => { continued = true; });

  assert.equal(res.statusCode, 403);
  assert.equal(continued, false);
});
