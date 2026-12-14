const request = require('supertest');
const axios = require('axios');
const createApp = require('../app');
const Incident = require('../src/models/Incident');
const { executeServiceCheck } = require('../src/services/checkService');
const { registerTestUser, createTestService } = require('./helpers/testHelpers');

const app = createApp();

describe('Dashboard Stats & Demo Flaky Endpoint', () => {
  it('computes accurate uptime %, avg response time, open incidents, and MTTR', async () => {
    const { token } = await registerTestUser(app);
    const { service: svcA } = await createTestService(app, token, { name: 'Service A' });
    const { service: svcB } = await createTestService(app, token, { name: 'Service B' });

    const axiosSpy = jest.spyOn(axios, 'get');

    // Service A: 2 up checks
    axiosSpy.mockResolvedValue({ status: 200 });
    await executeServiceCheck(svcA._id);
    await executeServiceCheck(svcA._id);

    // Service B: 3 down checks -> opens 1 incident
    axiosSpy.mockResolvedValue({ status: 503 });
    await executeServiceCheck(svcB._id);
    await executeServiceCheck(svcB._id);
    const opened = await executeServiceCheck(svcB._id);

    // Backdate incident startedAt by 60 seconds so resolved durationMs is measurable (~60000ms)
    await Incident.findByIdAndUpdate(opened.incident._id, {
      $set: { startedAt: new Date(Date.now() - 60000) },
    });

    // Resolve Service B incident via recovery check
    axiosSpy.mockResolvedValue({ status: 200 });
    await executeServiceCheck(svcB._id);

    // Total checks: 2 up (svcA) + 3 down + 1 up (svcB) = 6 checks, 3 up -> 50% uptime
    const statsRes = await request(app)
      .get('/api/dashboard/stats?window=24h')
      .set('Authorization', `Bearer ${token}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.success).toBe(true);
    expect(statsRes.body.data.summary.totalServices).toBe(2);
    expect(statsRes.body.data.summary.upServices).toBe(2);
    expect(statsRes.body.data.summary.totalChecks).toBe(6);
    expect(statsRes.body.data.summary.overallUptimePct).toBe(50);
    expect(statsRes.body.data.summary.avgResponseTimeMs).toBeGreaterThanOrEqual(1);
    expect(statsRes.body.data.summary.openIncidentsCount).toBe(0);
    expect(statsRes.body.data.summary.resolvedIncidentsCount).toBe(1);
    expect(statsRes.body.data.summary.mttrMs).toBeGreaterThanOrEqual(55000);
    expect(statsRes.body.data.serviceBreakdown).toHaveLength(2);
    expect(statsRes.body.data.uptimeTrend.length).toBeGreaterThanOrEqual(1);
  });

  it('supports /demo/flaky toggleable failure simulation for live demos', async () => {
    const downRes = await request(app).get('/demo/flaky');
    expect(downRes.status).toBe(503);

    const modeRes = await request(app).post('/api/demo/flaky/mode').send({ mode: 'up' });
    expect(modeRes.status).toBe(200);

    const upRes = await request(app).get('/demo/flaky');
    expect(upRes.status).toBe(200);
    expect(upRes.body.success).toBe(true);

    const forcedFailRes = await request(app).get('/demo/flaky?fail=true');
    expect(forcedFailRes.status).toBe(503);

    // Reset back to default down mode
    await request(app).post('/api/demo/flaky/mode').send({ mode: 'down' });
  });
});
