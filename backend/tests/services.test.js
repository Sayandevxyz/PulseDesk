const request = require('supertest');
const axios = require('axios');
const env = require('../src/config/env');
const createApp = require('../app');
const { registerTestUser, createTestService } = require('./helpers/testHelpers');

const app = createApp();

describe('Services CRUD, Validation & Check History', () => {
  const originalAllowPrivate = env.allowPrivateTargets;

  afterEach(() => {
    env.allowPrivateTargets = originalAllowPrivate;
  });
  it('supports full CRUD scoped to the owning user', async () => {
    const { token: ownerToken } = await registerTestUser(app);
    const { token: otherToken } = await registerTestUser(app);

    const created = await createTestService(app, ownerToken, {
      name: 'Auth Service',
      url: 'https://auth.example.com/healthz',
    });
    expect(created.status).toBe(201);
    expect(created.service.currentStatus).toBe('unknown');

    const serviceId = created.service._id;

    // Owner sees the service; another user does not
    const ownerList = await request(app)
      .get('/api/services')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data.services).toHaveLength(1);

    const otherList = await request(app)
      .get('/api/services')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherList.status).toBe(200);
    expect(otherList.body.data.services).toHaveLength(0);

    // Other user cannot fetch or update owner's service
    const forbiddenGet = await request(app)
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbiddenGet.status).toBe(404);

    // Owner updates service
    const updateRes = await request(app)
      .put(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Auth Service v2', intervalSeconds: 45 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.service.name).toBe('Auth Service v2');
    expect(updateRes.body.data.service.intervalSeconds).toBe(45);

    // Owner deletes service
    const deleteRes = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);

    const afterDelete = await request(app)
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(afterDelete.status).toBe(404);
  });

  it('rejects validation errors on service creation and invalid ObjectIds', async () => {
    const { token } = await registerTestUser(app);

    const badUrl = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Bad URL Service',
        url: 'ftp://example.com/health',
        intervalSeconds: 30,
      });
    expect(badUrl.status).toBe(400);
    expect(badUrl.body.success).toBe(false);

    env.allowPrivateTargets = false;
    const privateUrl = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Private URL Service',
        url: 'http://127.0.0.1/health',
        intervalSeconds: 30,
      });
    expect(privateUrl.status).toBe(400);

    env.allowPrivateTargets = true;
    const localDemo = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Local Demo Service',
        url: 'http://localhost:5000/demo/flaky',
        intervalSeconds: 30,
      });
    expect(localDemo.status).toBe(201);

    const loopbackDemo = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Loopback Demo Service',
        url: 'http://127.0.0.1:5000/demo/flaky',
        intervalSeconds: 30,
      });
    expect(loopbackDemo.status).toBe(201);

    const badInterval = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Fast Service',
        url: 'https://example.com',
        intervalSeconds: 2,
      });
    expect(badInterval.status).toBe(400);

    const badId = await request(app)
      .get('/api/services/not-a-valid-object-id')
      .set('Authorization', `Bearer ${token}`);
    expect(badId.status).toBe(400);
  });

  it('executes manual check now and returns paginated check history', async () => {
    const { token } = await registerTestUser(app);
    const { service } = await createTestService(app, token);

    const axiosSpy = jest.spyOn(axios, 'get').mockResolvedValue({ status: 200 });

    const check1 = await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);
    expect(check1.status).toBe(200);
    expect(check1.body.data.check.status).toBe('up');
    expect(check1.body.data.service.currentStatus).toBe('up');

    await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);

    axiosSpy.mockResolvedValueOnce({ status: 503 });
    await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);

    const historyRes = await request(app)
      .get(`/api/services/${service._id}/checks?page=1&limit=2`)
      .set('Authorization', `Bearer ${token}`);

    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.items).toHaveLength(2);
    expect(historyRes.body.data.pagination.totalItems).toBe(3);
    expect(historyRes.body.data.pagination.totalPages).toBe(2);
    expect(historyRes.body.data.stats.totalChecks).toBe(3);
    expect(historyRes.body.data.stats.upChecks).toBe(2);
  });
});
