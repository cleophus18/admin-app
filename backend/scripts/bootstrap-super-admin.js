import 'dotenv/config';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { initializeFirebaseAdmin } from '../src/services/firebase.js';

const uid = process.argv[2];
const allowedUids = (process.env.SUPER_ADMIN_BOOTSTRAP_UIDS ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

if (!uid || !allowedUids.includes(uid)) {
  console.error('Provide a UID listed in SUPER_ADMIN_BOOTSTRAP_UIDS.');
  process.exitCode = 1;
} else {
  try {
    initializeFirebaseAdmin();
    const user = await getAuth().getUser(uid);
    await getFirestore().collection('userProfiles').doc(uid).set({
      uid,
      email: user.email ?? null,
      displayName: user.displayName ?? null,
      role: 'super_admin',
      status: 'active',
      businessId: null,
      updatedAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp()
    }, { merge: true });
    console.log(`Super-admin profile provisioned for ${uid}.`);
  } catch (error) {
    console.error('Super-admin bootstrap failed:', error.message);
    process.exitCode = 1;
  }
}
