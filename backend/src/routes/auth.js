import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { isValidBootstrapKey, provisionInitialSuperAdmin } from '../services/adminBootstrap.js';

const router = Router();
const bootstrapSchema = z.object({
  setupKey: z.string().min(1).max(256),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  displayName: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(128)
});

router.post('/bootstrap', async (req, res, next) => {
  const configuredKey = process.env.INITIAL_SUPER_ADMIN_SETUP_KEY ?? '';
  if (!configuredKey) {
    return res.status(503).json({ error: 'Initial administrator setup is not enabled on the server.' });
  }
  const parsed = bootstrapSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Enter a valid email, display name, setup key, and password of at least 12 characters.' });
  }
  if (!isValidBootstrapKey(parsed.data.setupKey, configuredKey)) {
    return res.status(403).json({ error: 'The one-time setup key is invalid.' });
  }

  try {
    const user = await provisionInitialSuperAdmin(parsed.data);
    return res.status(201).json({ user });
  } catch (error) {
    if (error.code === 'auth/email-already-exists') {
      return res.status(409).json({ error: 'An account with that email already exists. Use the existing super-admin bootstrap process for existing accounts.' });
    }
    if (error.code === 'bootstrap/already-completed') {
      return res.status(409).json({ error: 'Initial super-admin setup has already been completed.' });
    }
    return next(error);
  }
});

router.get('/me', authenticate, (req, res) => {
  const requestedRole = req.query.role;
  if (requestedRole && !['super_admin', 'business_admin'].includes(requestedRole)) {
    return res.status(400).json({ error: 'Choose a valid administrator level.' });
  }
  if (requestedRole && req.user.role !== requestedRole) {
    const selectedLabel = requestedRole === 'super_admin' ? 'Super administrator' : 'Business administrator';
    return res.status(403).json({ error: `This account is not provisioned as ${selectedLabel}. Choose the administrator level that matches your account.` });
  }
  const { uid, email, displayName, role, businessId, status } = req.user;
  res.json({ user: { uid, email, displayName: displayName ?? null, role, businessId: businessId ?? null, status } });
});

export default router;
