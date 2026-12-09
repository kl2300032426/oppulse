const s = require('../../src/validators/schemas');

const validIncident = { title: 'Database is down', service: 'payments-api', severity: 'SEV1' };

describe('registerSchema', () => {
  test('accepts valid input and normalises email', () => {
    const r = s.registerSchema.parse({ name: 'Nagendra', email: '  NAG@Example.com ', password: 'secret123' });
    expect(r.email).toBe('nag@example.com');
  });

  test.each([
    [{ name: 'N', email: 'a@b.co', password: 'secret123' }, 'name'],
    [{ name: 'Nag', email: 'not-an-email', password: 'secret123' }, 'email'],
    [{ name: 'Nag', email: 'a@b.co', password: 'short1' }, 'password'],
    [{ name: 'Nag', email: 'a@b.co', password: 'onlyletters' }, 'password'],
  ])('rejects bad input (%#) on field %s', (input, field) => {
    const r = s.registerSchema.safeParse(input);
    expect(r.success).toBe(false);
    expect(r.error.issues[0].path[0]).toBe(field);
  });
});

describe('loginSchema', () => {
  test('rejects a NoSQL-injection object as password', () => {
    const r = s.loginSchema.safeParse({ email: 'a@b.co', password: { $gt: '' } });
    expect(r.success).toBe(false);
  });
});

describe('createIncidentSchema', () => {
  test('fills defaults and lowercases service', () => {
    const r = s.createIncidentSchema.parse({ ...validIncident, service: 'Payments-API' });
    expect(r).toMatchObject({ service: 'payments-api', environment: 'production', description: '' });
  });

  test('rejects unknown severity', () => {
    expect(s.createIncidentSchema.safeParse({ ...validIncident, severity: 'SEV9' }).success).toBe(false);
  });

  test('rejects service names with spaces', () => {
    expect(s.createIncidentSchema.safeParse({ ...validIncident, service: 'my service' }).success).toBe(false);
  });

  test('rejects an invalid assignee id', () => {
    expect(s.createIncidentSchema.safeParse({ ...validIncident, assignee: '123' }).success).toBe(false);
  });
});

describe('updateIncidentSchema', () => {
  test('does NOT add default values (would overwrite saved data)', () => {
    expect(s.updateIncidentSchema.parse({ title: 'New title here' })).toEqual({ title: 'New title here' });
  });

  test('rejects an empty update', () => {
    expect(s.updateIncidentSchema.safeParse({}).success).toBe(false);
  });

  test('rejects status changes (they have their own endpoint)', () => {
    expect(s.updateIncidentSchema.safeParse({ status: 'resolved' }).success).toBe(false);
  });

  test('allows clearing the assignee with null', () => {
    expect(s.updateIncidentSchema.parse({ assignee: null })).toEqual({ assignee: null });
  });
});

describe('changeStatusSchema', () => {
  test('needs a note to resolve', () => {
    const r = s.changeStatusSchema.safeParse({ status: 'resolved' });
    expect(r.success).toBe(false);
    expect(r.error.issues[0].path).toEqual(['note']);
  });

  test('note is optional for other statuses', () => {
    expect(s.changeStatusSchema.parse({ status: 'investigating' })).toEqual({ status: 'investigating', note: '' });
  });
});

describe('listIncidentsQuerySchema', () => {
  test('turns query strings into numbers and sets defaults', () => {
    expect(s.listIncidentsQuerySchema.parse({ page: '3' })).toEqual({ page: 3, limit: 10, sort: 'newest' });
  });

  test('caps limit at 50', () => {
    expect(s.listIncidentsQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});
