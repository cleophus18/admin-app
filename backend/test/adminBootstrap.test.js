import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidBootstrapKey, provisionInitialSuperAdmin } from '../src/services/adminBootstrap.js';

function createFakeServices() {
  const users = new Map();
  const profiles = new Map();
  const systemDocs = new Map();
  let nextUid = 1;
  const auth = {
    async createUser(input) {
      const user = { uid: `generated-uid-${nextUid++}`, ...input };
      users.set(user.uid, user);
      return user;
    },
    async deleteUser(uid) {
      users.delete(uid);
    }
  };
  const firestore = {
    collection(name) {
      return {
        doc(id) {
          return { collection: name, id };
        },
        where(field, operator, value) {
          return {
            limit() {
              return { collection: name, field, operator, value };
            }
          };
        }
      };
    },
    async runTransaction(callback) {
      const writes = [];
      const transaction = {
        async get(reference) {
          if (reference.collection === 'system') {
            return { exists: systemDocs.has(reference.id) };
          }
          const matchingProfiles = [...profiles.values()].filter((profile) => profile[reference.field] === reference.value);
          return { empty: matchingProfiles.length === 0 };
        },
        create(reference, value) {
          writes.push({ reference, value });
        }
      };
      await callback(transaction);
      for (const { reference, value } of writes) {
        if (reference.collection === 'userProfiles') profiles.set(reference.id, value);
        if (reference.collection === 'system') systemDocs.set(reference.id, value);
      }
    }
  };
  return { auth, firestore, users, profiles, systemDocs };
}

test('bootstrap keys require an exact configured secret', () => {
  assert.equal(isValidBootstrapKey('a'.repeat(32), 'a'.repeat(32)), true);
  assert.equal(isValidBootstrapKey('a'.repeat(31), 'a'.repeat(32)), false);
  assert.equal(isValidBootstrapKey('a'.repeat(32), ''), false);
});

test('initial admin profile is generated server-side and setup can only complete once', async () => {
  const services = createFakeServices();
  const input = {
    email: 'admin@example.com',
    password: 'a-strong-password',
    displayName: 'First Admin',
    role: 'business_admin',
    status: 'inactive'
  };
  const user = await provisionInitialSuperAdmin(input, {
    auth: services.auth,
    firestore: services.firestore,
    serverTimestamp: () => 'server-time'
  });

  assert.deepEqual(user, {
    uid: 'generated-uid-1',
    email: 'admin@example.com',
    displayName: 'First Admin',
    role: 'super_admin',
    status: 'active'
  });
  assert.deepEqual(services.profiles.get(user.uid), {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    role: 'super_admin',
    status: 'active',
    businessId: null,
    createdAt: 'server-time',
    updatedAt: 'server-time'
  });

  await assert.rejects(
    provisionInitialSuperAdmin(input, {
      auth: services.auth,
      firestore: services.firestore,
      serverTimestamp: () => 'server-time'
    }),
    { code: 'bootstrap/already-completed' }
  );
  assert.equal(services.users.has('generated-uid-2'), false);
});
