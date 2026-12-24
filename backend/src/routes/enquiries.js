import { Router } from 'express';
import { z } from 'zod';
import { enquiryLimiter } from '../middleware/rateLimits.js';
import { sendEnquiryNotification } from '../services/email.js';
import { createEnquiry, setEnquiryNotificationStatus } from '../services/enquiries.js';

const router = Router();
const enquirySchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(5000)
}).strict();

router.post('/', enquiryLimiter, async (req, res, next) => {
  const parsed = enquirySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Enter a valid name, email, subject, and enquiry message.' });
  }

  try {
    const enquiryId = await createEnquiry(parsed.data);
    try {
      await sendEnquiryNotification(parsed.data);
      await setEnquiryNotificationStatus(enquiryId, 'sent');
      return res.status(201).json({ enquiryId, notificationSent: true });
    } catch (error) {
      const errorCode = error.code ?? 'email/unknown';
      await setEnquiryNotificationStatus(enquiryId, 'failed', errorCode);
      console.error('Customer enquiry notification failed:', { code: errorCode });
      return res.status(201).json({
        enquiryId,
        notificationSent: false,
        message: 'Your enquiry was received, but the notification could not be delivered.'
      });
    }
  } catch (error) {
    return next(error);
  }
});

export default router;
