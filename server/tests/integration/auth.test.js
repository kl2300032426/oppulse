const request = require('supertest');
const { app, connect, clear, close, registerUser } = require('./helpers');
const User = require('../../src/models/User');

beforeAll(connect);
afterEach(clear);
afterAll(close);

describe('POST /api/auth/register', () => {
  test('creates a user, returns a token, never returns the password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Nagendra', email: 'nag@test.dev', password: 'Password123' });

    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ name: 'Nagendra', email: 'nag@test.dev', role: 'engineer' });
    expect(JSON.stringify(res.body)).not.toMatch(/Password123|password/);
  });

  test('stores a bcrypt hash, not the plain password', async () => {
    await registerUser({ email: 'hash@test.dev' });
    const saved = await User.findOne({ email: 'hash@test.dev' }).select('+password');
    expect(saved.password).not.toBe('Password123');
    expect(saved.password).toMatch(/^\$2[aby]\$/);
  });

  test('ignores a "role" field sent by the client', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Sneaky', email: 'sneaky@test.dev', password: 'Password123', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('engineer');
  });

  test('rejects a duplicate email with 409', async () => {
    await registerUser({ email: 'dup@test.dev' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Again', email: 'DUP@test.dev', password: 'Password123' });
    expect(res.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => registerUser({ email: 'login@test.dev', password: 'Password123' }));

  test('logs in with correct details', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'login@test.dev', password: 'Password123' });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  test('wrong password and unknown email give the same 401 message', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ email: 'login@test.dev', password: 'nope12345' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'ghost@test.dev', password: 'nope12345' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  test('blocks NoSQL injection in the password field', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'login@test.dev', password: { $ne: null } });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/auth/me and /api/users', () => {
  test('returns the logged-in user', async () => {
    const { auth, user } = await registerUser();
    const res = await request(app).get('/api/auth/me').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(user.id);
  });

  test('returns 401 if the user was deleted after login', async () => {
    const { auth, user } = await registerUser();
    await User.findByIdAndDelete(user.id);
    const res = await request(app).get('/api/auth/me').set(auth);
    expect(res.status).toBe(401);
  });

  test('lists users without passwords', async () => {
    const { auth } = await registerUser();
    await registerUser();
    const res = await request(app).get('/api/users').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    res.body.data.forEach((u) => expect(u.password).toBeUndefined());
  });
});
