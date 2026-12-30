import { safeErrorDetails } from '../utils/safeErrorLogging.js';

export function errorHandler(error, req, res, next) {
  const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status >= 500) {
    console.error('Request failed:', {
      ...safeErrorDetails(error, req),
      method: req.method,
      path: req.path,
      status
    });
  }
  if (res.headersSent) return next(error);
  return res.status(status).json({ error: status === 400 ? 'Invalid request body.' : 'An unexpected server error occurred.' });
}
