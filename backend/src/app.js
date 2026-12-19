import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { getConfig } from './config/env.js';
import { initializeFirebaseAdmin } from './services/firebase.js';
import authRoutes from './routes/auth.js';
import businessRoutes from './routes/businesses.js';
import integrationRoutes from './routes/integrations.js';

const config = getConfig();
initializeFirebaseAdmin();
const app = express();
const allowedOrigins = new Set([
  ...config.FRONTEND_ORIGIN,
  'https://orbit-platform-2026.web.app'
]);

app.disable('x-powered-by');
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin))
}));
app.use(express.json({
  limit: '256kb',
  verify: (req, res, buffer) => {
    req.rawBody = Buffer.from(buffer);
  }
}));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/integrations', integrationRoutes);

app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
app.use((error, req, res, next) => {
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status >= 500) console.error('Request failed:', error.message);
  if (res.headersSent) return next(error);
  return res.status(status).json({ error: status === 400 ? 'Invalid request body.' : 'An unexpected server error occurred.' });
});

export { app };
export default app;
export { config };
