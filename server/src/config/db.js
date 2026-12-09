const mongoose = require('mongoose');

// Mongoose drops query fields that are not in the schema.
// NoSQL injection (e.g. { "$gt": "" } sent as a password) is blocked earlier:
// every request body and query is parsed by a zod schema that only accepts
// plain strings/numbers, so an object can never reach a Mongo filter.
mongoose.set('strictQuery', true);

async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
