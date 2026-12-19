import { getFirestore } from 'firebase-admin/firestore';
import { beforeUserCreated, beforeUserSignedIn } from 'firebase-functions/v2/identity';
import { HttpsError } from 'firebase-functions/v2/https';
import { initializeFirebaseAdmin } from './services/firebase.js';

initializeFirebaseAdmin();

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
