const env = require('./src/config/env');
const { connectDB, disconnectDB } = require('./src/config/db');
const { startMonitorWorker, stopMonitorWorker } = require('./src/jobs/monitorWorker');
const createApp = require('./app');

async function bootstrap() {
  await connectDB(env.mongoUri);
  console.log(`[PulseDesk] Connected to MongoDB`);

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[PulseDesk] API server listening on port ${env.port} (${env.nodeEnv})`);
  });

  startMonitorWorker();
  console.log(`[PulseDesk] Health-check worker started (${env.workerCron})`);

  const shutdown = async (signal) => {
    console.log(`[PulseDesk] Received ${signal}, shutting down gracefully...`);
    stopMonitorWorker();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[PulseDesk] Failed to start server:', err);
  process.exit(1);
});
