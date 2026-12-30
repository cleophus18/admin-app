import { randomUUID } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { encryptSecret, createIntegrationSecret } from './credentials.js';
import { safeErrorDetails } from '../utils/safeErrorLogging.js';

const db = () => getFirestore();

export async function listBusinesses() {
  const snapshot = await db().collection('businesses').orderBy('createdAt', 'desc').get();
  return snapshot.docs.map((document) => {
    const data = document.data();
    return {
      id: document.id,
      ...data,
      integration: {
        status: data.integration?.status ?? 'disconnected',
        lastEventAt: data.integration?.lastEventAt ?? null
      }
    };
  });
}

export async function getBusiness(businessId) {
  const snapshot = await db().collection('businesses').doc(businessId).get();
  if (!snapshot.exists) return null;
  const { integration, ...business } = snapshot.data();
  return {
    id: snapshot.id,
    ...business,
    integration: {
      status: integration?.status ?? 'disconnected',
      lastEventAt: integration?.lastEventAt ?? null
    }
  };
}

export async function createBusiness(input, creatorUid, dependencies = {}) {
  const businessId = dependencies.businessId ?? randomUUID();
  const administratorUid = dependencies.administratorUid ?? randomUUID();
  const secret = (dependencies.createIntegrationSecret ?? createIntegrationSecret)();
  const encryptedSecret = (dependencies.encryptSecret ?? encryptSecret)(secret);
  const auth = dependencies.auth ?? getAuth();
  const firestore = dependencies.firestore ?? db();
  const serverTimestamp = dependencies.serverTimestamp ?? FieldValue.serverTimestamp;
  const businessRef = firestore.collection('businesses').doc(businessId);
  const profiles = firestore.collection('userProfiles');
  const profileRef = profiles.doc(administratorUid);
  let authCreationAttempted = false;

  try {
    const timestamp = serverTimestamp();
    const business = {
      name: input.name,
      description: input.description,
      category: input.category,
      websiteUrl: input.websiteUrl ?? null,
      branding: input.branding ?? {},
      features: input.features,
      status: 'active',
      createdBy: creatorUid,
      createdAt: timestamp,
      updatedAt: timestamp,
      integration: {
        status: 'pending',
        secret: encryptedSecret,
        connectedAt: timestamp
      }
    };
    const batch = firestore.batch();
    batch.create(businessRef, business);
    batch.create(profileRef, {
      uid: administratorUid,
      email: input.admin.email,
      displayName: input.admin.displayName,
      role: 'business_admin',
      status: 'active',
      businessId,
      createdAt: timestamp,
      updatedAt: timestamp
    });
    await batch.commit();

    authCreationAttempted = true;
    const createdUser = await auth.createUser({
      uid: administratorUid,
      email: input.admin.email,
      password: input.admin.temporaryPassword,
      displayName: input.admin.displayName,
      disabled: false
    });
    return {
      business: { id: businessId, ...business, createdAt: undefined, updatedAt: undefined, integration: { status: 'pending' } },
      administrator: { uid: createdUser.uid, email: input.admin.email },
      integrationSecret: secret
    };
  } catch (error) {
    try {
      const cleanupBatch = firestore.batch();
      cleanupBatch.delete(businessRef);
      cleanupBatch.delete(profileRef);
      await cleanupBatch.commit();
    } catch (cleanupError) {
      console.error('Failed to remove Firestore data after business registration failed:', safeErrorDetails(cleanupError));
    }
    if (authCreationAttempted) {
      try {
        await auth.deleteUser(administratorUid);
      } catch (cleanupError) {
        if (cleanupError?.code !== 'auth/user-not-found') {
          console.error('Failed to remove Firebase Auth user after business registration failed:', safeErrorDetails(cleanupError));
        }
      }
    }
    throw error;
  }
}
