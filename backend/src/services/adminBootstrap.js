import { timingSafeEqual } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

export function isValidBootstrapKey(providedKey, configuredKey) {
  if (typeof providedKey !== 'string' || typeof configuredKey !== 'string' || !configuredKey) {
    return false;
  }
  const provided = Buffer.from(providedKey, 'utf8');
  const configured = Buffer.from(configuredKey, 'utf8');
  return provided.length === configured.length && timingSafeEqual(provided, configured);
}

export async function provisionInitialSuperAdmin(input, dependencies = {}) {
  const auth = dependencies.auth ?? getAuth();
  const firestore = dependencies.firestore ?? getFirestore();
  const serverTimestamp = dependencies.serverTimestamp ?? FieldValue.serverTimestamp;
  const createdUser = await auth.createUser({
    email: input.email,
    password: input.password,
    displayName: input.displayName,
    disabled: false
  });
  try {
    const profiles = firestore.collection('userProfiles');
    const profileRef = profiles.doc(createdUser.uid);
    const setupRef = firestore.collection('system').doc('adminSetup');
    const timestamp = serverTimestamp();
    const profile = {
      uid: createdUser.uid,
      email: createdUser.email ?? input.email,
      displayName: createdUser.displayName ?? input.displayName,
      role: 'super_admin',
      status: 'active',
      businessId: null,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    await firestore.runTransaction(async (transaction) => {
      const setupSnapshot = await transaction.get(setupRef);
      const existingAdmins = await transaction.get(profiles.where('role', '==', 'super_admin').limit(1));
      if (setupSnapshot.exists || !existingAdmins.empty) {
        const error = new Error('Initial super-admin setup has already been completed.');
        error.code = 'bootstrap/already-completed';
        throw error;
      }
      transaction.create(profileRef, profile);
      transaction.create(setupRef, {
        uid: createdUser.uid,
        createdAt: timestamp
      });
    });

    return {
      uid: profile.uid,
      email: profile.email,
      displayName: profile.displayName,
      role: profile.role,
      status: profile.status
    };
  } catch (error) {
    try {
      await auth.deleteUser(createdUser.uid);
    } catch (cleanupError) {
      console.error('Failed to clean up an unprovisioned bootstrap account:', cleanupError.message);
    }
    throw error;
  }
}
