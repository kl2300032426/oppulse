// Shared setup for tests that need a real MongoDB.
// Uses MONGO_URI_TEST if set, otherwise starts an in-memory MongoDB
// (mongodb-memory-server downloads the binary on the first run).
const mongoose = require('mongoose');
const request = require('supertest');
const { createApp } = require('../../src/app');
const User = require('../../src/models/User');

let mongod;
const app = createApp();

async function connect() {
  let uri = process.env.MONGO_URI_TEST;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongod = await MongoMemoryServer.create();
    uri = mongod.getUri('opspulse-test');
  }
  await mongoose.connect(uri);
}

async function clear() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

async function close() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

let counter = 0;

/** Registers a new user through the API and returns { user, token, auth }. */
async function registerUser(overrides = {}) {
  counter += 1;
  const body = {
    name: `User ${counter}`,
    email: `user${counter}@test.dev`,
    password: 'Password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  const { user, token } = res.body.data;
  return { user, token, auth: { Authorization: `Bearer ${token}` } };
}

/** Creates an admin directly in the DB (the API never allows it) and logs in. */
async function createAdmin() {
  counter += 1;
  const email = `admin${counter}@test.dev`;
  await User.create({ name: 'Admin', email, password: 'Admin12345', role: 'admin' });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'Admin12345' });
  return { user: res.body.data.user, token: res.body.data.token, auth: { Authorization: `Bearer ${res.body.data.token}` } };
}

const sampleIncident = (overrides = {}) => ({
  title: 'Payments API is timing out',
  description: 'p99 latency above 5s',
  service: 'payments-api',
  severity: 'SEV2',
  ...overrides,
});

module.exports = { app, connect, clear, close, registerUser, createAdmin, sampleIncident };
