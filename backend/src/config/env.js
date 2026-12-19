import { z } from 'zod';

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT;

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_ORIGIN: z.string().url().default(projectId ? `https://${projectId}.web.app` : 'http://localhost:5173'),
  FIREBASE_PROJECT_ID: z.string().min(1).default(projectId || 'local-project'),
  WEBHOOK_CLOCK_TOLERANCE_SECONDS: z.coerce.number().int().positive().default(300)
});

export function getConfig() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid backend configuration: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
  }
  return parsed.data;
}
