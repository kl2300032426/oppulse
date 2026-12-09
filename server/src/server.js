const { config, assertConfig } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');

async function start() {
  assertConfig();
  await connectDB(config.mongoUri);
  console.log('MongoDB connected');

  const server = createApp().listen(config.port, () => {
    console.log(`OpsPulse API running on http://localhost:${config.port}/api`);
  });

  // Close cleanly on Ctrl+C or when a host (Docker, Render...) stops the app.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
