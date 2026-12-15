process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'pulsedesk-test-jwt-secret-key-2026';

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { ensureIndexes } = require('../src/config/db');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
  await ensureIndexes();
});

afterEach(async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
