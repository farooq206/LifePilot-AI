import { API_URL } from '../config.js';

// Calls the backend and always throws a readable Error on failure.
export async function apiRequest(path, { method = 'GET', body } = {}) {
  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the LifePilot AI backend. Check that it is running.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // empty or non-JSON response
  }

  if (!response.ok) {
    const detail = data?.detail;
    throw new Error(
      typeof detail === 'string' ? detail : 'Something went wrong. Please try again.'
    );
  }

  return data;
}
