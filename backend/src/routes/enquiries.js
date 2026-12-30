import { Router } from 'express';
import { z } from 'zod';
import { enquiryLimiter } from '../middleware/rateLimits.js';
import { getConfig } from '../config/env.js';
import { sendEnquiryNotification } from '../services/email.js';
import { createEnquiry, setEnquiryNotificationStatus } from '../services/enquiries.js';

const enquirySchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(5000)
}).strict();

export function createEnquiryRouter(dependencies = {}) {
  const saveEnquiry = dependencies.createEnquiry ?? createEnquiry;
  const sendNotification = dependencies.sendEnquiryNotification ?? sendEnquiryNotification;
  const updateNotificationStatus = dependencies.setEnquiryNotificationStatus ?? setEnquiryNotificationStatus;
  const limitEnquiry = dependencies.enquiryLimiter ?? enquiryLimiter;
  const router = Router();

  router.post('/', limitEnquiry, async (req, res, next) => {
    const parsed = enquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a valid name, email, subject, and enquiry message.' });
    }

    try {
      const businessId = dependencies.businessOriginMap?.[req.get('origin')];
      const enquiryId = await saveEnquiry({
        ...parsed.data,
        ...(businessId ? { businessId } : {})
      });
      let notificationFailed = false;
      let notificationError;
      try {
        await sendNotification(parsed.data);
      } catch (error) {
        notificationFailed = true;
        notificationError = error;
      }

      if (notificationFailed) {
        const errorCode = typeof notificationError?.code === 'string' ? notificationError.code : 'email/unknown';
        await updateNotificationStatus(enquiryId, 'failed', errorCode);
        console.error('Customer enquiry notification failed:', { code: errorCode });
        return res.status(201).json({
          enquiryId,
          notificationSent: false,
          message: 'Your enquiry was received, but the notification could not be delivered.'
        });
      }

      await updateNotificationStatus(enquiryId, 'sent');
      return res.status(201).json({ enquiryId, notificationSent: true });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

export default createEnquiryRouter({
  businessOriginMap: getConfig().ENQUIRY_BUSINESS_ORIGIN_MAP
});
