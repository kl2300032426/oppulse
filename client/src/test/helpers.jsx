import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

/**
 * Fakes the API. `routes` maps "METHOD /path" to a response body,
 * a [status, body] pair, or a function (url, options) => [status, body].
 */
export function mockFetch(routes) {
  const fn = vi.fn(async (url, options = {}) => {
    const method = options.method || 'GET';
    const path = new URL(url, 'http://localhost').pathname.replace(/^\/api/, '');
    const handler = routes[`${method} ${path}`];
    if (!handler) return new Response(JSON.stringify({ success: false, error: { message: `No mock for ${method} ${path}` } }), { status: 500 });
    let result;
    if (typeof handler === 'function') result = handler(url, options);
    else if (Array.isArray(handler)) result = handler;
    else result = [200, handler];
    const [status, body] = result;
    return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

export const testUser = { id: 'u1', name: 'Nagendra T', email: 'nag@test.dev', role: 'engineer' };

/** Renders the full app at a URL. With loggedIn, a token is saved and /auth/me must be mocked. */
export function renderApp(url, { loggedIn = false } = {}) {
  if (loggedIn) localStorage.setItem('opspulse_token', 'fake-token');
  return render(
    <MemoryRouter initialEntries={[url]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}
