import { auth } from './firebase.js';

export const apiBaseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const API_REQUEST_TIMEOUT_MS = 45000;

export async function apiRequest(path, options = {}) {
  if (!auth?.currentUser) throw new Error('You must be signed in to do that.');
  const endpoint = `${apiBaseUrl}/${path.replace(/^\/+/, '')}`;
  const controller = new AbortController();
  const timeoutError = new Error('ORBIT_API_TIMEOUT');
  let timeoutId;
  const timeout = new Promise((resolve, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      reject(timeoutError);
    }, API_REQUEST_TIMEOUT_MS);
  });

  const request = async () => {
    const token = await auth.currentUser.getIdToken();
    const response = await fetch(endpoint, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
        Authorization: `Bearer ${token}`
      }
    });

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
  };

  try {
    return await Promise.race([request(), timeout]);
  } catch (error) {
    if (error === timeoutError || error.name === 'AbortError') {
      throw new Error('The ORBIT API did not respond within 45 seconds. It may be starting after an idle period; please try again.');
    }
    if (error instanceof TypeError) {
      throw new Error(`Could not connect to the ORBIT API at ${apiBaseUrl}. Check your network connection and try again.`);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
