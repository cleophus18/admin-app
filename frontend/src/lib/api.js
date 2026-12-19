import { auth } from './firebase.js';

export const apiBaseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export async function apiRequest(path, options = {}) {
  if (!auth?.currentUser) throw new Error('You must be signed in to do that.');
  const token = await auth.currentUser.getIdToken();
  const endpoint = `${apiBaseUrl}/${path.replace(/^\/+/, '')}`;
  let response;
  try {
    response = await fetch(endpoint, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
        Authorization: `Bearer ${token}`
      }
    });
  } catch {
    throw new Error(`Could not connect to the ORBIT API at ${apiBaseUrl}. Check your network connection and try again.`);
  }

  const contentType = response.headers.get('content-type') || '';
  let body = {};
  if (contentType.includes('application/json')) {
    try {
      body = await response.json();
    } catch {
      throw new Error('The ORBIT API returned an unreadable response.');
    }
  }
  if (response.status === 401) {
    throw new Error(body?.error || 'Your sign-in session has expired. Please sign in again.');
  }
  if (!response.ok) {
    throw new Error(body?.error || `The ORBIT API request failed (${response.status}).`);
  }
  return body;
}
