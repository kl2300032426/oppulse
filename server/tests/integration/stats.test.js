const request = require('supertest');
const { app, connect, clear, close, registerUser } = require('./helpers');
const Incident = require('../../src/models/Incident');

beforeAll(connect);
afterEach(clear);
afterAll(close);

test('GET /api/stats/summary returns counts and MTTR', async () => {
  const { auth, user } = await registerUser();
  const now = Date.now();
  const base = { service: 'api', reporter: user.id, title: 'Some incident title' };

  await Incident.create([
    { ...base, severity: 'SEV1', status: 'open', assignee: user.id },
    { ...base, severity: 'SEV2', status: 'investigating' },
    // resolved in 30 and 90 minutes -> MTTR 60
    { ...base, severity: 'SEV3', status: 'resolved', createdAt: new Date(now - 30 * 60000), resolvedAt: new Date(now) },
    { ...base, severity: 'SEV3', status: 'resolved', createdAt: new Date(now - 90 * 60000), resolvedAt: new Date(now) },
  ]);

  const res = await request(app).get('/api/stats/summary').set(auth);

  expect(res.status).toBe(200);
  expect(res.body.data).toMatchObject({
    total: 4,
    active: 2,
    assignedToMe: 1,
    resolvedLast30Days: 2,
    mttrMinutesLast30Days: 60,
    byStatus: { open: 1, investigating: 1, identified: 0, monitoring: 0, resolved: 2 },
    activeBySeverity: { SEV1: 1, SEV2: 1, SEV3: 0, SEV4: 0 },
  });
});

test('summary works on an empty database', async () => {
  const { auth } = await registerUser();
  const res = await request(app).get('/api/stats/summary').set(auth);
  expect(res.body.data.total).toBe(0);
  expect(res.body.data.mttrMinutesLast30Days).toBeNull();
});
