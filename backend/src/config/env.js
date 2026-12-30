import { z } from 'zod';

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT;

const enquiryBusinessOriginMap = z.string().default('{}').transform((value, context) => {
  let mapping;
  try {
    mapping = JSON.parse(value);
  } catch {
    context.addIssue({
      code: 'custom',
      message: 'must be a JSON object mapping HTTP(S) origins to business IDs'
    });
    return z.NEVER;
  }
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
    context.addIssue({
      code: 'custom',
      message: 'must be a JSON object mapping HTTP(S) origins to business IDs'
    });
    return z.NEVER;
  }

  const result = {};
  for (const [origin, businessId] of Object.entries(mapping)) {
    let url;
    try {
      url = new URL(origin);
    } catch {
      url = null;
    }
    if (!url || !['http:', 'https:'].includes(url.protocol) || url.origin !== origin) {
      context.addIssue({
        code: 'custom',
        message: `contains an invalid HTTP(S) origin: ${origin}`
      });
    }
    if (
      typeof businessId !== 'string'
      || businessId.length === 0
      || businessId.trim() !== businessId
      || businessId.includes('/')
    ) {
      context.addIssue({
        code: 'custom',
        message: `contains an invalid business ID for origin: ${origin}`
      });
    } else {
      result[origin] = businessId;
    }
  }
  return result;
});

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_URL: z.string().url().refine((value) => ['http:', 'https:'].includes(new URL(value).protocol), 'must use HTTP or HTTPS')
    .default('https://orbit-platform-2026.web.app').transform((value) => new URL(value).origin),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173').transform((value) => (
    [...new Set(value.split(',').map((origin) => origin.trim().replace(/\/+$/, '')).filter(Boolean))]
  )).refine((origins) => origins.length > 0 && origins.every((origin) => {
    try {
      const url = new URL(origin);
      return ['http:', 'https:'].includes(url.protocol) && url.origin === origin;
    } catch {
      return false;
    }
  }), 'must contain comma-separated HTTP(S) origins without paths'),
  FIREBASE_PROJECT_ID: z.string().min(1).default(projectId || 'local-project'),
  FIREBASE_CLIENT_EMAIL: z.string().email().optional().or(z.literal('')),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  ENQUIRY_BUSINESS_ORIGIN_MAP: enquiryBusinessOriginMap,
  EMAIL_SERVICE_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  ADMIN_NOTIFICATION_EMAIL: z.string().trim().email().optional().or(z.literal('')),
  INITIAL_SUPER_ADMIN_SETUP_KEY: z.string().default('').refine(
    (value) => value.length === 0 || value.length >= 32,
    'must be empty or at least 32 characters'
  ),
  WEBHOOK_CLOCK_TOLERANCE_SECONDS: z.coerce.number().int().positive().default(300)
}).superRefine((config, context) => {
  const hasClientEmail = Boolean(config.FIREBASE_CLIENT_EMAIL);
  const hasPrivateKey = Boolean(config.FIREBASE_PRIVATE_KEY);
  if (hasClientEmail !== hasPrivateKey) {
    context.addIssue({
      code: 'custom',
      path: ['FIREBASE_CLIENT_EMAIL'],
      message: 'FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY must be configured together'
    });
  }
  if (Boolean(config.EMAIL_SERVICE_API_KEY) !== Boolean(config.EMAIL_FROM)) {
    context.addIssue({
      code: 'custom',
      path: ['EMAIL_SERVICE_API_KEY'],
      message: 'EMAIL_SERVICE_API_KEY and EMAIL_FROM must be configured together'
    });
  }
});

export function getConfig() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid backend configuration: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
  }
  return parsed.data;
}
