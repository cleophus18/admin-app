import { createHmac, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { getConfig } from '../config/env.js';
import { integrationLimiter } from '../middleware/rateLimits.js';
import { decryptSecret } from '../services/credentials.js';

const router = Router();
const eventSchema = z.object({
  id: z.string().min(1).max(160).regex(/^[A-Za-z0-9._:-]+$/),
  type: z.string().min(1).max(120).regex(/^[A-Za-z0-9._:-]+$/),
  occurredAt: z.string().datetime().optional(),
  data: z.record(z.string(), z.unknown()).default({})
}).strict();

router.post('/:businessId/events', integrationLimiter, async (req, res, next) => {
  try {
    const timestampHeader = req.get('x-integration-timestamp') ?? '';
    const signatureHeader = req.get('x-integration-signature') ?? '';
    const timestamp = Number(timestampHeader);
    const { WEBHOOK_CLOCK_TOLERANCE_SECONDS } = getConfig();
    if (!Number.isInteger(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > WEBHOOK_CLOCK_TOLERANCE_SECONDS) {
      return res.status(401).json({ error: 'Missing or expired integration timestamp.' });
    }

    const businessRef = getFirestore().collection('businesses').doc(req.params.businessId);
    const businessSnapshot = await businessRef.get();
    if (!businessSnapshot.exists || businessSnapshot.data().status !== 'active') {
      return res.status(404).json({ error: 'Active business not found.' });
    }
    const integration = businessSnapshot.data().integration;
    if (!integration?.secret || !['pending', 'connected'].includes(integration.status)) {
      return res.status(401).json({ error: 'Integration is not connected.' });
    }

    const secret = decryptSecret(integration.secret);
    const expected = `sha256=${createHmac('sha256', secret).update(`${timestampHeader}.`).update(req.rawBody).digest('hex')}`;
    const suppliedBuffer = Buffer.from(signatureHeader);
    const expectedBuffer = Buffer.from(expected);
    if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) {
      return res.status(401).json({ error: 'Invalid integration signature.' });
    }

    const parsed = eventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid event payload.', details: parsed.error.flatten() });
    }
    const eventRef = businessRef.collection('events').doc(parsed.data.id);
    const result = await getFirestore().runTransaction(async (transaction) => {
      const existing = await transaction.get(eventRef);
      if (existing.exists) return false;
      transaction.create(eventRef, {
        ...parsed.data,
        receivedAt: FieldValue.serverTimestamp(),
        source: 'website'
      });
      transaction.update(businessRef, {
        'integration.status': 'connected',
        'integration.lastEventAt': FieldValue.serverTimestamp()
      });
      return true;
    });
    return res.status(result ? 202 : 200).json({ accepted: true, duplicate: !result });
  } catch (error) {
    next(error);
  }
});

export default router;
