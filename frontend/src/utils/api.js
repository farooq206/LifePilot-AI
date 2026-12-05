
import { API_URL } from '../config.js';

function getCsrfToken() {
  const cookie = document.cookie
    .split('; ')
    .find(item => item.startsWith('lifepilot_csrf='));

  return cookie ? decodeURIComponent(cookie.split('=').slice(1).join('=')) : null;
}

// Calls the backend and always throws a readable Error on failure.
export async function apiRequest(path, { method = 'GET', body } = {}) {
  const requestMethod = method.toUpperCase();
  const headers = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(requestMethod)) {
    const csrfToken = getCsrfToken();

    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
  }

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method: requestMethod,
      credentials: 'include',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      'Cannot reach the LifePilot AI backend. Check that it is running.'
    );
  }

  let data = null;

  try {
    data = await response.json();
  } catch {
    // Empty or non-JSON response.
  }

  if (!response.ok) {
    const detail = data?.detail;

    throw new Error(
      typeof detail === 'string'
        ? detail
        : 'Something went wrong. Please try again.'
    );
  }

  return data;
}
