const request = require('supertest');
const createApp = require('../app');

const app = createApp();

describe('Demo flaky endpoint', () => {
  it('preserves mode and request state across the existing route aliases', async () => {
    const setMode = await request(app).post('/api/demo/flaky/mode').send({ mode: 'up' });
    expect(setMode.status).toBe(200);
    expect(setMode.body.data.mode).toBe('up');

    const status = await request(app).get('/demo/flaky/status');
    expect(status.status).toBe(200);
    expect(status.body).toMatchObject({
      success: true,
      data: { mode: 'up', requestCount: 0 },
      message: 'Demo endpoint state retrieved.',
    });

    const healthy = await request(app).get('/api/demo/flaky');
    expect(healthy.status).toBe(200);
    expect(healthy.body).toMatchObject({
      success: true,
      data: { mode: 'up', requestCount: 1 },
      message: 'Demo endpoint is healthy (200 OK).',
    });

    const failing = await request(app).get('/demo/flaky?fail=true');
    expect(failing.status).toBe(503);
    expect(failing.body).toMatchObject({
      success: false,
      data: { mode: 'up', requestCount: 2 },
      message: 'Simulated 503 Service Unavailable from /demo/flaky',
    });
    expect(Object.keys(failing.body).sort()).toEqual(['data', 'message', 'success']);
  });

  it('validates mode input with the shared response envelope', async () => {
    const response = await request(app).post('/demo/flaky/mode').send({ mode: 'invalid' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      message: 'Mode must be one of: up, down, flaky',
      data: { errors: [{ location: 'body', field: 'mode' }] },
    });
    expect(Object.keys(response.body).sort()).toEqual(['data', 'message', 'success']);
  });

  it('applies the existing two-of-three failure policy in flaky mode', async () => {
    await request(app).post('/demo/flaky/mode').send({ mode: 'flaky' });
    const priorStatus = await request(app).get('/api/demo/flaky/status');

    const response = await request(app).get('/demo/flaky');
    const nextRequestCount = priorStatus.body.data.requestCount + 1;

    expect(response.status).toBe(nextRequestCount % 3 === 0 ? 200 : 503);
    expect(response.body.data).toEqual({ mode: 'flaky', requestCount: nextRequestCount });
  });
});
