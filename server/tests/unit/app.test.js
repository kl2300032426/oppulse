// HTTP tests that stop before any database call, so they run without MongoDB.
const request = require('supertest');
const mongoose = require('mongoose');
const { createApp } = require('../../src/app');
const { errorHandler } = require('../../src/middleware/errorHandler');
const ApiError = require('../../src/utils/ApiError');
const { _internal } = require('../../src/controllers/incident.controller');

const app = createApp();

describe('app without database', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok' } });
  });

  test('unknown route returns JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('protected route without token returns 401', async () => {
    const res = await request(app).get('/api/incidents');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('protected route with a fake token returns 401', async () => {
    const res = await request(app).get('/api/incidents').set('Authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/log in again/i);
  });

  test('broken JSON body returns 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/not valid JSON/);
  });

  test('register with bad data returns 400 with field details', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'x', password: '1' });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  test('security headers are set and x-powered-by is hidden', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('errorHandler', () => {
  function run(err) {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    errorHandler(err, {}, res, () => {});
    return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
  }

  test('ApiError keeps its status and code', () => {
    const { status, body } = run(ApiError.forbidden());
    expect(status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN');
  });

  test('Mongoose CastError becomes 400', () => {
    const err = new mongoose.Error.CastError('ObjectId', 'abc', '_id');
    expect(run(err).status).toBe(400);
  });

  test('duplicate key error becomes 409', () => {
    const { status, body } = run({ code: 11000, keyValue: { email: 'a@b.co' } });
    expect(status).toBe(409);
    expect(body.error.message).toMatch(/email/);
  });

  test('unknown error becomes 500', () => {
    expect(run(new Error('boom')).status).toBe(500);
  });
});

describe('escapeRegex', () => {
  test('makes special characters literal', () => {
    const re = new RegExp(_internal.escapeRegex('a.b*(c)'));
    expect(re.test('a.b*(c)')).toBe(true);
    expect(re.test('aXbbbc')).toBe(false);
  });
});
