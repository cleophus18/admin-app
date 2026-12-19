import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();

router.get('/me', authenticate, (req, res) => {
  const { uid, email, displayName, role, businessId, status } = req.user;
  res.json({ user: { uid, email, displayName: displayName ?? null, role, businessId: businessId ?? null, status } });
});

export default router;
