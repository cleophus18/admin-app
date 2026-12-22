import { z } from 'zod';

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT;

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_ORIGIN: z.string().default('https://orbit-platform-2026.web.app,http://localhost:5173').transform((value) => (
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
  INITIAL_SUPER_ADMIN_SETUP_KEY: z.string().default('').refine(
    (value) => value.length === 0 || value.length >= 32,
    'must be empty or at least 32 characters'
  ),
  WEBHOOK_CLOCK_TOLERANCE_SECONDS: z.coerce.number().int().positive().default(300)
});

export function getConfig() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid backend configuration: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
  }
  return parsed.data;
}
