const request = require('supertest');
const mongoose = require('mongoose');
const { app, connect, clear, close, registerUser, createAdmin, sampleIncident } = require('./helpers');
const Incident = require('../../src/models/Incident');

beforeAll(connect);
afterEach(clear);
afterAll(close);

async function createIncident(auth, overrides) {
  const res = await request(app).post('/api/incidents').set(auth).send(sampleIncident(overrides));
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('POST /api/incidents', () => {
  test('creates an incident with status "open" and a timeline entry', async () => {
    const { auth, user } = await registerUser();
    const incident = await createIncident(auth);

    expect(incident).toMatchObject({
      title: 'Payments API is timing out',
      status: 'open',
      environment: 'production',
      reporter: { id: user.id },
      assignee: null,
    });
    expect(incident.timeline).toHaveLength(1);
    expect(incident.timeline[0].type).toBe('created');
    expect(incident.allowedNextStatuses).toEqual(['investigating', 'resolved']);
  });

  test('saves the incident in MongoDB', async () => {
    const { auth } = await registerUser();
    const incident = await createIncident(auth);
    const inDb = await Incident.findById(incident.id);
    expect(inDb.service).toBe('payments-api');
  });

  test('rejects invalid data with field details', async () => {
    const { auth } = await registerUser();
    const res = await request(app).post('/api/incidents').set(auth).send({ title: 'x', severity: 'BAD' });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['title', 'service', 'severity']));
  });

  test('rejects an assignee that does not exist', async () => {
    const { auth } = await registerUser();
    const res = await request(app)
      .post('/api/incidents')
      .set(auth)
      .send(sampleIncident({ assignee: new mongoose.Types.ObjectId().toString() }));
    expect(res.status).toBe(400);
  });
});

describe('GET /api/incidents (filters + pagination)', () => {
  let alice;
  let bob;

  beforeEach(async () => {
    alice = await registerUser();
    bob = await registerUser();
    await createIncident(alice.auth, { title: 'Checkout errors 500', service: 'checkout', severity: 'SEV1', assignee: bob.user.id });
    await createIncident(alice.auth, { title: 'Slow search results', service: 'search', severity: 'SEV3' });
    await createIncident(alice.auth, { title: 'Disk almost full', service: 'logging', severity: 'SEV2', environment: 'staging' });
  });

  test('returns items without the timeline, plus pagination meta', async () => {
    const res = await request(app).get('/api/incidents?limit=2').set(alice.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].timeline).toBeUndefined();
    expect(res.body.meta).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
  });

  test('page 2 returns the rest', async () => {
    const res = await request(app).get('/api/incidents?limit=2&page=2').set(alice.auth);
    expect(res.body.data).toHaveLength(1);
  });

  test('filters by severity and environment', async () => {
    const sev = await request(app).get('/api/incidents?severity=SEV1').set(alice.auth);
    expect(sev.body.data.map((i) => i.service)).toEqual(['checkout']);
    const env = await request(app).get('/api/incidents?environment=staging').set(alice.auth);
    expect(env.body.data.map((i) => i.service)).toEqual(['logging']);
  });

  test('searches title and service, case-insensitive, regex-safe', async () => {
    const res = await request(app).get('/api/incidents?q=SEARCH').set(alice.auth);
    expect(res.body.data.map((i) => i.service)).toEqual(['search']);
    const weird = await request(app).get(`/api/incidents?q=${encodeURIComponent('.*')}`).set(alice.auth);
    expect(weird.status).toBe(200);
    expect(weird.body.data).toHaveLength(0);
  });

  test('assignee=me and assignee=unassigned', async () => {
    const mine = await request(app).get('/api/incidents?assignee=me').set(bob.auth);
    expect(mine.body.data.map((i) => i.service)).toEqual(['checkout']);
    const none = await request(app).get('/api/incidents?assignee=unassigned').set(bob.auth);
    expect(none.body.meta.total).toBe(2);
  });

  test('sort=severity puts SEV1 first', async () => {
    const res = await request(app).get('/api/incidents?sort=severity').set(alice.auth);
    expect(res.body.data.map((i) => i.severity)).toEqual(['SEV1', 'SEV2', 'SEV3']);
  });

  test('rejects bad query values', async () => {
    const res = await request(app).get('/api/incidents?severity=SEV7').set(alice.auth);
    expect(res.status).toBe(400);
  });
});

describe('GET /api/incidents/:id', () => {
  test('returns 400 for a badly formed id and 404 for a missing one', async () => {
    const { auth } = await registerUser();
    expect((await request(app).get('/api/incidents/123').set(auth)).status).toBe(400);
    const missing = new mongoose.Types.ObjectId().toString();
    expect((await request(app).get(`/api/incidents/${missing}`).set(auth)).status).toBe(404);
  });
});

describe('PATCH /api/incidents/:id', () => {
  test('updates only the sent fields and records it in the timeline', async () => {
    const { auth } = await registerUser();
    const incident = await createIncident(auth, { environment: 'staging' });

    const res = await request(app)
      .patch(`/api/incidents/${incident.id}`)
      .set(auth)
      .send({ title: 'Payments API fully down', severity: 'SEV1' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ title: 'Payments API fully down', severity: 'SEV1', environment: 'staging' });
    expect(res.body.data.timeline[0]).toMatchObject({ type: 'update', message: 'Updated title, severity' });
  });

  test('assigns and unassigns a user', async () => {
    const owner = await registerUser();
    const helper = await registerUser({ name: 'Helper Person' });
    const incident = await createIncident(owner.auth);

    const assigned = await request(app).patch(`/api/incidents/${incident.id}`).set(owner.auth).send({ assignee: helper.user.id });
    expect(assigned.body.data.assignee).toMatchObject({ id: helper.user.id, name: 'Helper Person' });
    expect(assigned.body.data.timeline[0].message).toBe('Assigned to Helper Person');

    const cleared = await request(app).patch(`/api/incidents/${incident.id}`).set(owner.auth).send({ assignee: null });
    expect(cleared.body.data.assignee).toBeNull();
    expect(cleared.body.data.timeline[0].message).toBe('Unassigned');
  });

  test('does not allow changing status through this endpoint', async () => {
    const { auth } = await registerUser();
    const incident = await createIncident(auth);
    const res = await request(app).patch(`/api/incidents/${incident.id}`).set(auth).send({ status: 'resolved' });
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/incidents/:id/status', () => {
  let auth;
  let incident;
  const move = (status, note) =>
    request(app).patch(`/api/incidents/${incident.id}/status`).set(auth).send({ status, note });

  beforeEach(async () => {
    ({ auth } = await registerUser());
    incident = await createIncident(auth);
  });

  test('follows the full lifecycle and tracks resolvedAt', async () => {
    expect((await move('investigating')).status).toBe(200);
    expect((await move('identified', 'Bad deploy')).status).toBe(200);
    expect((await move('monitoring')).status).toBe(200);

    const resolved = await move('resolved', 'Rolled back to v1.4.2');
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('resolved');
    expect(resolved.body.data.resolvedAt).not.toBeNull();
    expect(resolved.body.data.resolutionNote).toBe('Rolled back to v1.4.2');
    expect(resolved.body.data.timeline).toHaveLength(5);
  });

  test('blocks an invalid jump with 422 and lists allowed moves', async () => {
    const res = await move('monitoring');
    expect(res.status).toBe(422);
    expect(res.body.error.details.allowed).toEqual(['investigating', 'resolved']);
  });

  test('blocks moving to the same status', async () => {
    expect((await move('open')).status).toBe(422);
  });

  test('needs a resolution note to resolve', async () => {
    const res = await move('resolved');
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('note');
  });

  test('reopening clears resolvedAt and the resolution note', async () => {
    await move('resolved', 'False alarm, monitor misfired');
    const reopened = await move('investigating', 'It came back');
    expect(reopened.body.data.resolvedAt).toBeNull();
    expect(reopened.body.data.resolutionNote).toBe('');
  });
});

describe('POST /api/incidents/:id/notes', () => {
  test('adds a note to the top of the timeline', async () => {
    const { auth, user } = await registerUser();
    const incident = await createIncident(auth);
    const res = await request(app).post(`/api/incidents/${incident.id}/notes`).set(auth).send({ message: 'Restarted pods' });
    expect(res.status).toBe(201);
    expect(res.body.data.timeline[0]).toMatchObject({ type: 'note', message: 'Restarted pods', author: { id: user.id } });
  });

  test('rejects an empty note', async () => {
    const { auth } = await registerUser();
    const incident = await createIncident(auth);
    const res = await request(app).post(`/api/incidents/${incident.id}/notes`).set(auth).send({ message: '   ' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/incidents/:id', () => {
  test('only the reporter or an admin can delete', async () => {
    const reporter = await registerUser();
    const other = await registerUser();
    const admin = await createAdmin();
    const first = await createIncident(reporter.auth);
    const second = await createIncident(reporter.auth);

    expect((await request(app).delete(`/api/incidents/${first.id}`).set(other.auth)).status).toBe(403);
    expect((await request(app).delete(`/api/incidents/${first.id}`).set(reporter.auth)).status).toBe(204);
    expect((await request(app).delete(`/api/incidents/${second.id}`).set(admin.auth)).status).toBe(204);
    expect(await Incident.countDocuments()).toBe(0);
  });
});
