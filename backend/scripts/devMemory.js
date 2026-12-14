const path = require('path');
const { spawn } = require('child_process');

async function main() {
  let MongoMemoryServer;
  try {
    ({ MongoMemoryServer } = require('mongodb-memory-server'));
  } catch {
    console.error(
      '[PulseDesk] mongodb-memory-server is not installed. Run "npm install" in backend/ first.'
    );
    process.exit(1);
  }

  console.log('[PulseDesk] Starting in-memory MongoDB for local development...');
  const mongod = await MongoMemoryServer.create({
    instance: { dbName: 'pulsedesk' },
  });

  const mongoUri = mongod.getUri();
  console.log(`[PulseDesk] In-memory MongoDB ready at ${mongoUri}`);

  const child = spawn(process.execPath, [path.resolve(__dirname, '../server.js')], {
    cwd: path.resolve(__dirname, '..'),
    env: {
      ...process.env,
      MONGO_URI: mongoUri,
    },
    stdio: 'inherit',
  });

  const shutdown = async (signal) => {
    if (!child.killed) {
      child.kill(signal);
    }
    await mongod.stop();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  child.on('exit', async (code) => {
    await mongod.stop();
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error('[PulseDesk] Failed to start dev:memory server:', err);
  process.exit(1);
});
