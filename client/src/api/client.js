// One place for all HTTP calls: adds the token, parses JSON,
// and turns API errors into a single error type the UI can show.

const BASE_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'opspulse_token';

export const tokenStore = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* storage blocked: user stays logged in until refresh */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

export class ApiRequestError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Field errors from the server as { fieldName: message }. */
  get fieldErrors() {
    if (!Array.isArray(this.details)) return {};
    return Object.fromEntries(this.details.map((d) => [d.field, d.message]));
  }
}

// Lets AuthContext react when any request gets a 401 (expired token).
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function request(path, { method = 'GET', body, params } = {}) {
  let url = `${BASE_URL}${path}`;
  if (params) {
    const clean = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
    if (clean.length) url += `?${new URLSearchParams(clean)}`;
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiRequestError(0, 'NETWORK_ERROR', 'Cannot reach the server. Is the API running?');
  }

  if (res.status === 204) return null;

  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.success === false) {
    if (res.status === 401 && token) onUnauthorized();
    const err = json?.error || {};
    throw new ApiRequestError(res.status, err.code || 'UNKNOWN', err.message || `Request failed (${res.status})`, err.details);
  }
  return json;
}

export const api = {
  // auth
  register: (data) => request('/auth/register', { method: 'POST', body: data }).then((r) => r.data),
  login: (data) => request('/auth/login', { method: 'POST', body: data }).then((r) => r.data),
  me: () => request('/auth/me').then((r) => r.data.user),
  users: () => request('/users').then((r) => r.data),

  // incidents
  listIncidents: (params) => request('/incidents', { params }), // returns { data, meta }
  getIncident: (id) => request(`/incidents/${id}`).then((r) => r.data),
  createIncident: (data) => request('/incidents', { method: 'POST', body: data }).then((r) => r.data),
  updateIncident: (id, data) => request(`/incidents/${id}`, { method: 'PATCH', body: data }).then((r) => r.data),
  changeStatus: (id, status, note) =>
    request(`/incidents/${id}/status`, { method: 'PATCH', body: { status, note } }).then((r) => r.data),
  addNote: (id, message) => request(`/incidents/${id}/notes`, { method: 'POST', body: { message } }).then((r) => r.data),
  deleteIncident: (id) => request(`/incidents/${id}`, { method: 'DELETE' }),

  // dashboard
  summary: () => request('/stats/summary').then((r) => r.data),
};
