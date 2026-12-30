import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requireBusinessAccess, requireSuperAdmin } from '../middleware/authorize.js';
import { createBusiness, getBusiness, listBusinesses } from '../services/businesses.js';
import { getFirestore } from 'firebase-admin/firestore';
import { sendWelcomeEmail } from '../services/email.js';

const router = Router();
const httpUrl = z.string().url().refine((value) => {
  if (!value || !URL.canParse(value)) return false;
  return ['http:', 'https:'].includes(new URL(value).protocol);
}, 'must use HTTP or HTTPS');
export const createBusinessSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().max(80).default('General'),
  websiteUrl: z.union([httpUrl, z.literal('')]).optional().transform((value) => value || undefined),
  branding: z.object({
    logoUrl: z.union([httpUrl, z.literal('')]).optional(),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()
  }).default({}),
  features: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  admin: z.object({
    email: z.string().email(),
    displayName: z.string().trim().min(1).max(120),
    temporaryPassword: z.string().min(12).max(128)
  })
});

router.use(authenticate);

router.get('/', requireSuperAdmin, async (req, res, next) => {
  try {
    res.json({ businesses: await listBusinesses() });
  } catch (error) {
    next(error);
  }
});

router.post('/', requireSuperAdmin, async (req, res, next) => {
  const parsed = createBusinessSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid business details.', details: parsed.error.flatten() });
  }
  try {
    const result = await createBusiness(parsed.data, req.user.uid);
    let emailSent = false;
    try {
      await sendWelcomeEmail(result.administrator.email, parsed.data.admin.displayName);
      emailSent = true;
    } catch (emailError) {
      console.error('Business administrator verification email failed:', { code: emailError.code ?? 'email/unknown' });
    }
    res.status(201).json({ ...result, emailSent });
  } catch (error) {
    if (error.code === 'auth/email-already-exists') {
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }
    next(error);
  }
});

router.get('/:businessId', requireBusinessAccess, async (req, res, next) => {
  try {
    const business = await getBusiness(req.params.businessId);
    if (!business) return res.status(404).json({ error: 'Business not found.' });
    res.json({ business });
  } catch (error) {
    next(error);
  }
});

router.get('/:businessId/events', requireBusinessAccess, async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 25, 1), 100);
    const snapshot = await getFirestore()
      .collection('businesses').doc(req.params.businessId)
      .collection('events').orderBy('receivedAt', 'desc').limit(limit).get();
    res.json({ events: snapshot.docs.map((document) => ({ id: document.id, ...document.data() })) });
  } catch (error) {
    next(error);
  }
});

export default router;
