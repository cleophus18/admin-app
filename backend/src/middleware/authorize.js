import { getFirestore } from 'firebase-admin/firestore';

export function requireSuperAdmin(req, res, next) {
  if (req.user?.role !== 'super_admin') {
    return res.status(403).json({ error: 'Super-admin access required.' });
  }
  return next();
}

export async function requireBusinessAccess(req, res, next, services = {}) {
  const requestedBusinessId = req.params.businessId;
  if (req.user?.role === 'super_admin') {
    return next();
  }
  if (req.user?.role !== 'business_admin' || req.user.businessId !== requestedBusinessId) {
    return res.status(403).json({ error: 'You do not have access to this business.' });
  }
  try {
    const business = await (services.firestore ?? getFirestore())
      .collection('businesses').doc(requestedBusinessId).get();
    if (!business.exists || business.data().status !== 'active') {
      return res.status(403).json({ error: 'This business is not active.' });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}
