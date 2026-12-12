// Small fetch wrapper. Customer and admin sessions are stored separately,
// so an admin and a customer can be logged in on the same browser for demos.
export const TOKEN_KEYS = { user: 'pf_user_token', admin: 'pf_admin_token' };

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details || {};
  }
}

export const getToken = (scope = 'user') => {
  try {
    return localStorage.getItem(TOKEN_KEYS[scope]);
  } catch {
    return null;
  }
};

export const setToken = (scope, token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEYS[scope], token);
    else localStorage.removeItem(TOKEN_KEYS[scope]);
  } catch {
    /* storage unavailable */
  }
};

export async function api(path, { method = 'GET', body, scope = 'user', signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken(scope);
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      setToken(scope, null);
      window.dispatchEvent(new CustomEvent('pf:logout', { detail: scope }));
    }
    throw new ApiError(res.status, data.message || `Request failed (${res.status})`, data.details);
  }
  return data;
}

export const adminApi = (path, opts = {}) => api(path.startsWith('/admin') ? path : `/admin${path}`, { ...opts, scope: 'admin' });
