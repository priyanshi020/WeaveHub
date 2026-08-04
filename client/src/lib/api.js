/**
 * The single place the client talks to the API.
 *
 * Responsibilities:
 *  - attach the access token to every authenticated request
 *  - transparently refresh an expired access token and replay the request once
 *  - collapse concurrent refreshes into one in-flight call
 *  - normalise the server's error envelope into a thrown ApiError
 *
 * Access tokens live in memory plus sessionStorage; the refresh token is an
 * httpOnly cookie the browser sends on its own, so it is never readable here.
 */

const BASE = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'wh_access_token';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    /** Field-level validation problems, as [{ field, message }]. */
    this.details = details ?? null;
  }

  /** Zod/Mongoose field errors keyed by field name, for form rendering. */
  get fieldErrors() {
    if (!Array.isArray(this.details)) return {};
    return this.details.reduce((acc, d) => {
      if (d?.field) acc[d.field] = d.message;
      return acc;
    }, {});
  }
}

/* ------------------------------------------------------------------ *
 * Token storage
 * ------------------------------------------------------------------ */

let accessToken = null;

/** Listeners notified when the session is dropped, so contexts can reset. */
const sessionListeners = new Set();

export const onSessionExpired = (fn) => {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
};

export function setAccessToken(token) {
  accessToken = token ?? null;
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private browsing with storage disabled — the in-memory copy still works */
  }
}

export function getAccessToken() {
  if (accessToken) return accessToken;
  try {
    accessToken = sessionStorage.getItem(TOKEN_KEY);
  } catch {
    accessToken = null;
  }
  return accessToken;
}

/* ------------------------------------------------------------------ *
 * Refresh
 * ------------------------------------------------------------------ */

let refreshInFlight = null;

/**
 * Exchanges the refresh cookie for a new access token.
 * Concurrent callers await the same promise rather than each hitting the API.
 */
function refreshSession() {
  refreshInFlight ??= fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) throw new ApiError('Session expired', res.status);
      const body = await res.json();
      const token = body?.data?.accessToken;
      if (!token) throw new ApiError('Session expired', 401);
      setAccessToken(token);
      return body.data;
    })
    .catch((err) => {
      setAccessToken(null);
      sessionListeners.forEach((fn) => fn());
      throw err;
    })
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

export { refreshSession };

/* ------------------------------------------------------------------ *
 * Request
 * ------------------------------------------------------------------ */

const isFormData = (v) => typeof FormData !== 'undefined' && v instanceof FormData;

async function parse(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    // A proxy error page or a crash before the JSON handler ran.
    return { success: false, message: text.slice(0, 200) };
  }
}

/**
 * @param {string} path      path under /api, e.g. '/products'
 * @param {object} [options] fetch options plus:
 *   - body: plain object (JSON-encoded) or FormData (sent as-is)
 *   - params: object serialised into the query string, skipping empty values
 *   - auth: false to send the request without the bearer token
 *   - retryOn401: internal — prevents an infinite refresh loop
 */
export async function request(path, options = {}) {
  const { body, params, auth = true, retryOn401 = true, ...init } = options;

  let url = `${BASE}${path}`;
  if (params) {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) {
        if (!value.length) continue;
        qs.set(key, value.join(','));
      } else {
        qs.set(key, String(value));
      }
    }
    const query = qs.toString();
    if (query) url += `?${query}`;
  }

  const headers = { Accept: 'application/json', ...(init.headers ?? {}) };
  const token = auth ? getAccessToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (body !== undefined) {
    if (isFormData(body)) {
      payload = body; // let the browser set the multipart boundary
    } else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }

  const res = await fetch(url, {
    ...init,
    headers,
    body: payload,
    credentials: 'include',
  });

  /* An expired access token is recoverable: refresh once, then replay. */
  if (res.status === 401 && auth && retryOn401 && token) {
    try {
      await refreshSession();
      return request(path, { ...options, retryOn401: false });
    } catch {
      throw new ApiError('Your session has expired — please sign in again', 401);
    }
  }

  const json = await parse(res);

  if (!res.ok || json?.success === false) {
    throw new ApiError(
      json?.message || `Request failed (${res.status})`,
      res.status,
      json?.details
    );
  }

  return json;
}

const method = (verb) => (path, body, options) =>
  request(path, { ...options, method: verb, body });

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: method('POST'),
  patch: method('PATCH'),
  put: method('PUT'),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};

/* ------------------------------------------------------------------ *
 * Endpoint map
 *
 * Every call the UI makes is named here, so a route change on the server is a
 * one-line edit rather than a search across components.
 * ------------------------------------------------------------------ */

export const endpoints = {
  meta: {
    all: () => api.get('/meta', { auth: false }),
    categories: () => api.get('/meta/categories', { auth: false }),
    suppliers: (params) => api.get('/meta/suppliers', { params, auth: false }),
    storefront: (key) => api.get(`/meta/suppliers/${key}`, { auth: false }),
  },

  auth: {
    register: (body) => api.post('/auth/register', body, { auth: false }),
    login: (body) => api.post('/auth/login', body, { auth: false }),
    logout: () => api.post('/auth/logout', undefined, { auth: false }),
    me: () => api.get('/auth/me'),
    updateProfile: (body) => api.patch('/auth/profile', body),
    changePassword: (body) => api.post('/auth/change-password', body),
  },

  products: {
    list: (params) => api.get('/products', { params, auth: false }),
    featured: (limit = 8) => api.get('/products/featured', { params: { limit }, auth: false }),
    trending: (limit = 8) => api.get('/products/trending', { params: { limit }, auth: false }),
    suggest: (q) => api.get('/products/suggest', { params: { q }, auth: false }),
    one: (key) => api.get(`/products/${key}`, { auth: false }),
    similar: (key, limit = 6) =>
      api.get(`/products/${key}/similar`, { params: { limit }, auth: false }),
  },

  cart: {
    get: () => api.get('/cart'),
    add: (body) => api.post('/cart/items', body),
    update: (itemId, body) => api.patch(`/cart/items/${itemId}`, body),
    remove: (itemId) => api.delete(`/cart/items/${itemId}`),
    clear: () => api.delete('/cart'),
  },

  orders: {
    place: (body) => api.post('/orders', body),
    list: (params) => api.get('/orders', { params }),
    stats: () => api.get('/orders/stats'),
    one: (id) => api.get(`/orders/${id}`),
    cancel: (id, reason) => api.post(`/orders/${id}/cancel`, { reason }),
  },

  onboarding: {
    buyer: (body) => api.post('/onboarding/buyer', body),
    supplier: (body) => api.post('/onboarding/supplier', body),
    skip: () => api.post('/onboarding/skip'),
  },

  ai: {
    chat: (body) => api.post('/ai/chat', body),
    search: (body) => api.post('/ai/search', body),
    compare: (productIds) => api.post('/ai/compare', { productIds }),
    recommendations: (limit = 8) => api.get('/ai/recommendations', { params: { limit } }),
    history: (sessionId) => api.get(`/ai/history/${sessionId}`),
    onboardingState: () => api.get('/ai/onboarding'),
    onboardingTurn: (body) => api.post('/ai/onboarding', body),
  },

  supplier: {
    dashboard: () => api.get('/supplier/dashboard'),
    profile: () => api.get('/supplier/profile'),
    updateProfile: (body) => api.patch('/supplier/profile', body),
    products: (params) => api.get('/supplier/products', { params }),
    product: (id) => api.get(`/supplier/products/${id}`),
    createProduct: (body) => api.post('/supplier/products', body),
    updateProduct: (id, body) => api.patch(`/supplier/products/${id}`, body),
    deleteProduct: (id) => api.delete(`/supplier/products/${id}`),
    updateStock: (id, stock) => api.patch(`/supplier/products/${id}/stock`, { stock }),
    updateProductStatus: (id, status) => api.patch(`/supplier/products/${id}/status`, { status }),
    bulkStock: (updates) => api.post('/supplier/products/bulk-stock', { updates }),
    orders: (params) => api.get('/supplier/orders', { params }),
    order: (id) => api.get(`/supplier/orders/${id}`),
    updateOrderStatus: (id, body) => api.patch(`/supplier/orders/${id}/status`, body),
    upload: (formData) => api.post('/supplier/uploads', formData),
  },
};

export default api;
