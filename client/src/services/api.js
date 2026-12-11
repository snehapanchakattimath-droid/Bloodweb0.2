import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'bloodweb_token';
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export function getStoredToken() {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (!token) return;
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function clearStoredToken() {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  config.headers['X-Auth-Mode'] = 'session';
  const token = getStoredToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';

    if (status === 401) {
      clearStoredToken();
      window.dispatchEvent(new CustomEvent('bloodweb:unauthorized', { detail: { url } }));
    } else if (status === 403) {
      const message =
        error?.response?.data?.message || 'Access denied for your current account role.';
      window.dispatchEvent(new CustomEvent('bloodweb:forbidden', { detail: { message, url } }));
    }

    return Promise.reject(error);
  }
);
