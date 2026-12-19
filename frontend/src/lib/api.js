import { auth } from './firebase.js';

const apiUrl = import.meta.env.VITE_API_URL || '/api';

export async function apiRequest(path, options = {}) {
  if (!auth?.currentUser) throw new Error('You must be signed in to do that.');
  const token = await auth.currentUser.getIdToken();
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers
    }
  });
  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await response.json() : {};
  if (response.status === 404 && path === '/auth/me' && !contentType.includes('application/json')) {
    throw new Error('The ORBIT API is not deployed yet. Firebase is returning a Hosting 404 because the api Cloud Function is missing. Sign-in will work after the backend is deployed.');
  }
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
  return body;
}
