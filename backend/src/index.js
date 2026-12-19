import { getFirestore } from 'firebase-admin/firestore';
import { beforeUserCreated, beforeUserSignedIn } from 'firebase-functions/v2/identity';
import { onRequest } from 'firebase-functions/v2/https';
import { HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import app from './app.js';

const integrationEncryptionKey = defineSecret('INTEGRATION_ENCRYPTION_KEY');

export const denyPublicRegistration = beforeUserCreated(
  { region: 'us-central1' },
  () => {
    throw new HttpsError('permission-denied', 'Public account registration is disabled.');
  }
);

export const requireProvisionedAccount = beforeUserSignedIn(
  { region: 'us-central1' },
  async (event) => {
    const snapshot = await getFirestore().collection('userProfiles').doc(event.data.uid).get();
    const profile = snapshot.data();
    if (!profile || profile.status !== 'active' || !['super_admin', 'business_admin'].includes(profile.role)) {
      throw new HttpsError('permission-denied', 'This account has not been provisioned for ORBIT.');
    }
  }
);

export const api = onRequest(
  {
    region: 'us-central1',
    secrets: [integrationEncryptionKey]
  },
  (request, response) => {
    process.env.INTEGRATION_ENCRYPTION_KEY = integrationEncryptionKey.value();
    return app(request, response);
  }
);
