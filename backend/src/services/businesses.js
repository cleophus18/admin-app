import { randomUUID } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { encryptSecret, createIntegrationSecret } from './credentials.js';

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

export async function createBusiness(input, creatorUid) {
  const businessId = randomUUID();
  const secret = createIntegrationSecret();
  const auth = getAuth();
  let createdUser;

  try {
    createdUser = await auth.createUser({
      email: input.admin.email,
      password: input.admin.temporaryPassword,
      displayName: input.admin.displayName,
      disabled: false
    });
    const timestamp = FieldValue.serverTimestamp();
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
        secret: encryptSecret(secret),
        connectedAt: timestamp
      }
    };
    const batch = db().batch();
    batch.create(db().collection('businesses').doc(businessId), business);
    batch.create(db().collection('userProfiles').doc(createdUser.uid), {
      uid: createdUser.uid,
      email: input.admin.email,
      displayName: input.admin.displayName,
      role: 'business_admin',
      status: 'active',
      businessId,
      createdAt: timestamp,
      updatedAt: timestamp
    });
    await batch.commit();
    return {
      business: { id: businessId, ...business, createdAt: undefined, updatedAt: undefined, integration: { status: 'pending' } },
      administrator: { uid: createdUser.uid, email: input.admin.email },
      integrationSecret: secret
    };
  } catch (error) {
    if (createdUser) {
      await auth.deleteUser(createdUser.uid).catch((cleanupError) => {
        console.error('Failed to compensate for business provisioning error:', cleanupError.message);
      });
    }
    throw error;
  }
}
