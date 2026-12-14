const request = require('supertest');
const createApp = require('../app');
const { registerTestUser } = require('./helpers/testHelpers');

const app = createApp();

describe('Authentication API', () => {
  it('registers a new user, hashes password, and returns JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Dev',
      email: 'alice@example.com',
      password: 'StrongPassword123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.password).toBeUndefined();
  });

  it('rejects duplicate email registration with 409', async () => {
    await registerTestUser(app, { email: 'dup@example.com' });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: 'dup@example.com',
      password: 'StrongPassword123',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('rejects invalid registration input with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('logs in with valid credentials and rejects wrong password', async () => {
    await registerTestUser(app, {
      email: 'bob@example.com',
      password: 'CorrectPassword99',
    });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'CorrectPassword99',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.data.token).toBeTruthy();

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'WrongPassword',
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.success).toBe(false);
  });

  it('protects /api/auth/me and /api/services against unauthenticated requests', async () => {
    const noTokenRes = await request(app).get('/api/auth/me');
    expect(noTokenRes.status).toBe(401);

    const badTokenRes = await request(app)
      .get('/api/services')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badTokenRes.status).toBe(401);

    const { token } = await registerTestUser(app);
    const okRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.data.user.email).toBeDefined();
  });
});
