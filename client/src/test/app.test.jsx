import { describe, expect, test } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockFetch, renderApp, testUser } from './helpers';

const incident = {
  id: 'i1',
  title: 'Checkout API returning 502',
  description: 'Many users affected',
  service: 'checkout-api',
  environment: 'production',
  severity: 'SEV1',
  status: 'open',
  reporter: { id: 'u1', name: 'Nagendra T' },
  assignee: null,
  resolvedAt: null,
  resolutionNote: '',
  allowedNextStatuses: ['investigating', 'resolved'],
  createdAt: new Date().toISOString(),
  timeline: [{ id: 't1', type: 'created', author: { id: 'u1', name: 'Nagendra T' }, createdAt: new Date().toISOString() }],
};

describe('authentication', () => {
  test('guest is sent to the login page', async () => {
    mockFetch({});
    renderApp('/incidents');
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  test('shows field errors without calling the API', async () => {
    const fetch = mockFetch({});
    renderApp('/login');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  test('shows the server message on wrong password', async () => {
    mockFetch({
      'POST /auth/login': () => [401, { success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } }],
    });
    renderApp('/login');
    await userEvent.type(screen.getByLabelText('Email'), 'nag@test.dev');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  test('successful login saves the token and opens the dashboard', async () => {
    mockFetch({
      'POST /auth/login': { success: true, data: { user: testUser, token: 'jwt-123' } },
      'GET /stats/summary': {
        success: true,
        data: {
          total: 0, active: 0, assignedToMe: 0, resolvedLast30Days: 0, mttrMinutesLast30Days: null,
          byStatus: { open: 0, investigating: 0, identified: 0, monitoring: 0, resolved: 0 },
          activeBySeverity: { SEV1: 0, SEV2: 0, SEV3: 0, SEV4: 0 },
        },
      },
      'GET /incidents': { success: true, data: [], meta: { page: 1, limit: 5, total: 0, totalPages: 1 } },
    });
    renderApp('/login');
    await userEvent.type(screen.getByLabelText('Email'), 'nag@test.dev');
    await userEvent.type(screen.getByLabelText('Password'), 'Password123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Hi Nagendra' })).toBeInTheDocument();
    expect(localStorage.getItem('opspulse_token')).toBe('jwt-123');
    expect(await screen.findByText('All clear')).toBeInTheDocument();
  });
});

describe('incidents list', () => {
  test('renders rows and sends filters to the API', async () => {
    const fetch = mockFetch({
      'GET /auth/me': { success: true, data: { user: testUser } },
      'GET /incidents': { success: true, data: [incident], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } },
    });
    renderApp('/incidents', { loggedIn: true });

    const row = (await screen.findByText('Checkout API returning 502')).closest('tr');
    expect(within(row).getByText('SEV1')).toBeInTheDocument();
    expect(within(row).getByText('Unassigned')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Severity'), 'SEV1');
    await waitFor(() => {
      const urls = fetch.mock.calls.map(([u]) => String(u));
      expect(urls.some((u) => u.includes('/incidents?') && u.includes('severity=SEV1'))).toBe(true);
    });
  });

  test('shows an empty state', async () => {
    mockFetch({
      'GET /auth/me': { success: true, data: { user: testUser } },
      'GET /incidents': { success: true, data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } },
    });
    renderApp('/incidents', { loggedIn: true });
    expect(await screen.findByText('No incidents found')).toBeInTheDocument();
  });

  test('expired token logs the user out', async () => {
    mockFetch({
      'GET /auth/me': () => [401, { success: false, error: { message: 'Session expired' } }],
    });
    renderApp('/incidents', { loggedIn: true });
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(localStorage.getItem('opspulse_token')).toBeNull();
  });
});

describe('incident detail', () => {
  test('resolving asks for a note, then updates the status', async () => {
    const fetch = mockFetch({
      'GET /auth/me': { success: true, data: { user: testUser } },
      'GET /incidents/i1': { success: true, data: incident },
      'PATCH /incidents/i1/status': (_url, opts) => {
        const body = JSON.parse(opts.body);
        return [200, { success: true, data: { ...incident, status: body.status, resolutionNote: body.note, resolvedAt: new Date().toISOString(), allowedNextStatuses: ['investigating'] } }];
      },
    });
    renderApp('/incidents/i1', { loggedIn: true });

    await userEvent.click(await screen.findByRole('button', { name: 'Mark Resolved' }));
    await userEvent.click(screen.getByRole('button', { name: 'Resolve incident' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/resolution note/i);

    await userEvent.type(screen.getByLabelText('What fixed it?'), 'Rolled back the deploy');
    await userEvent.click(screen.getByRole('button', { name: 'Resolve incident' }));

    expect(await screen.findByText('Rolled back the deploy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reopen' })).toBeInTheDocument();
    const patch = fetch.mock.calls.find(([, o]) => o?.method === 'PATCH');
    expect(JSON.parse(patch[1].body)).toEqual({ status: 'resolved', note: 'Rolled back the deploy' });
  });

  test('shows a friendly message for a missing incident', async () => {
    mockFetch({
      'GET /auth/me': { success: true, data: { user: testUser } },
      'GET /incidents/nope': () => [404, { success: false, error: { code: 'NOT_FOUND', message: 'Incident not found' } }],
    });
    renderApp('/incidents/nope', { loggedIn: true });
    expect(await screen.findByText(/does not exist/)).toBeInTheDocument();
  });
});

describe('report incident form', () => {
  test('validates, then creates and opens the new incident', async () => {
    const fetch = mockFetch({
      'GET /auth/me': { success: true, data: { user: testUser } },
      'GET /users': { success: true, data: [testUser] },
      'POST /incidents': [201, { success: true, data: incident }],
      'GET /incidents/i1': { success: true, data: incident },
    });
    renderApp('/incidents/new', { loggedIn: true });

    await userEvent.click(await screen.findByRole('button', { name: 'Report incident' }));
    expect(screen.getByText('Title must be at least 5 characters')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Title'), 'Checkout API returning 502');
    await userEvent.type(screen.getByLabelText('Service'), 'Checkout-API');
    await userEvent.selectOptions(screen.getByLabelText('Severity'), 'SEV1');
    await userEvent.click(screen.getByRole('button', { name: 'Report incident' }));

    expect(await screen.findByRole('heading', { name: 'Checkout API returning 502' })).toBeInTheDocument();
    const post = fetch.mock.calls.find(([, o]) => o?.method === 'POST');
    expect(JSON.parse(post[1].body)).toMatchObject({ service: 'checkout-api', severity: 'SEV1', assignee: null });
  });
});
