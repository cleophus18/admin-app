import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const allowedRoles = new Set(['super_admin', 'business_admin']);

export async function authenticate(req, res, next, services = {}) {
  const authorization = req.get('authorization') ?? '';
  const match = authorization.match(/^Bearer (.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  let decoded;
  try {
    decoded = await (services.auth ?? getAuth()).verifyIdToken(match[1]);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }

  try {
    const profileSnapshot = await (services.firestore ?? getFirestore())
      .collection('userProfiles').doc(decoded.uid).get();
    if (!profileSnapshot.exists) {
      return res.status(403).json({ error: 'Account is not provisioned.' });
    }
    const profile = profileSnapshot.data();
    if (profile.status !== 'active' || !allowedRoles.has(profile.role)) {
      return res.status(403).json({ error: 'Account is inactive or has no valid role.' });
    }
    req.user = { uid: decoded.uid, email: decoded.email ?? null, ...profile };
    return next();
  } catch (error) {
    return next(error);
  }
}
