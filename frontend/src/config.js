// Central configuration. Set VITE_API_URL in frontend/.env for deployment.
const base = (import.meta.env?.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

export const API_URL = `${base}/api`;
