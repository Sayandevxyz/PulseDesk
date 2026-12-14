const request = require('supertest');

let userCounter = 0;

/**
 * Registers a test user via API and returns { user, token }.
 */
async function registerTestUser(app, overrides = {}) {
  userCounter += 1;
  const payload = {
    name: `Test Engineer ${userCounter}`,
    email: `engineer${userCounter}@pulsedesk.test`,
    password: 'Password123!',
    ...overrides,
  };

  const res = await request(app).post('/api/auth/register').send(payload);
  return {
    status: res.status,
    user: res.body?.data?.user,
    token: res.body?.data?.token,
    body: res.body,
  };
}

/**
 * Creates a monitored service for an authenticated user via API.
 */
async function createTestService(app, token, overrides = {}) {
  const payload = {
    name: 'Payments API',
    url: 'https://payments.example.com/health',
    intervalSeconds: 30,
    expectedStatus: 200,
    timeoutMs: 3000,
    ...overrides,
  };

  const res = await request(app)
    .post('/api/services')
    .set('Authorization', `Bearer ${token}`)
    .send(payload);

  return {
    status: res.status,
    service: res.body?.data?.service,
    body: res.body,
  };
}

module.exports = {
  registerTestUser,
  createTestService,
};
