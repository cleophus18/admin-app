import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getConfig } from './config/env.js';
import { initializeFirebaseAdmin } from './services/firebase.js';
import authRoutes from './routes/auth.js';
import businessRoutes from './routes/businesses.js';
import integrationRoutes from './routes/integrations.js';
import enquiryRoutes from './routes/enquiries.js';

const config = getConfig();
initializeFirebaseAdmin();
const app = express();
const allowedOrigins = new Set([
  config.FRONTEND_URL,
  ...config.FRONTEND_ORIGIN
]);

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({
  limit: '256kb',
  verify: (req, res, buffer) => {
    req.rawBody = Buffer.from(buffer);
  }
}));

app.get(['/healthz', '/api/health'], (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/integrations', integrationRoutes);
app.use('/api/enquiries', enquiryRoutes);

app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
app.use((error, req, res, next) => {
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status >= 500) {
    console.error('Request failed:', {
      name: error.name,
      code: typeof error.code === 'string' ? error.code : undefined,
      method: req.method,
      path: req.path,
      status
    });
  }
  if (res.headersSent) return next(error);
  return res.status(status).json({ error: status === 400 ? 'Invalid request body.' : 'An unexpected server error occurred.' });
});

export { app };
export default app;
export { config };
