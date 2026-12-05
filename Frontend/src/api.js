import axios from 'axios';

function getCsrfToken() {
  const match = document.cookie.split('; ').find((c) => c.startsWith('csrf-token='));
  return match ? match.split('=')[1] : '';
}

// Shared axios instance
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  withCredentials: true, // Send HttpOnly auth cookie automatically
});

// Attach CSRF token header on every mutating request
const SAFE_METHODS = new Set(['get', 'head', 'options']);
api.interceptors.request.use((config) => {
  if (!SAFE_METHODS.has((config.method || 'get').toLowerCase())) {
    config.headers['X-CSRF-Token'] = getCsrfToken();
  }
  // Keep Authorization header if explicitly set (backward compat)
  return config;
});

// Auto-logout on 401 (e.g. expired 8h JWT)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && !url.includes('/api/auth/login')) {
      localStorage.removeItem('user');
      localStorage.removeItem('loginAt');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
