const request = require('supertest');
const axios = require('axios');
const createApp = require('../app');
const Incident = require('../src/models/Incident');
const Service = require('../src/models/Service');
const { executeServiceCheck } = require('../src/services/checkService');
const { registerTestUser, createTestService } = require('./helpers/testHelpers');

const app = createApp();

describe('Incident Lifecycle, 3-Failure Rule & Race-Condition Guard', () => {
  it('opens an incident only after 3 consecutive failures, prevents duplicates, and auto-resolves on recovery', async () => {
    const { token } = await registerTestUser(app);
    const { service } = await createTestService(app, token, {
      name: 'Checkout Gateway',
      url: 'https://checkout.example.com/health',
      expectedStatus: 200,
    });

    const axiosSpy = jest.spyOn(axios, 'get').mockResolvedValue({ status: 503 });

    // Failure 1 -> degraded, no incident
    const check1 = await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);
    expect(check1.body.data.service.consecutiveFailures).toBe(1);
    expect(check1.body.data.service.currentStatus).toBe('degraded');
    expect(check1.body.data.incidentAction).toBeNull();
    expect(await Incident.countDocuments({ service: service._id })).toBe(0);

    // Failure 2 -> degraded, still no incident
    const check2 = await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);
    expect(check2.body.data.service.consecutiveFailures).toBe(2);
    expect(check2.body.data.service.currentStatus).toBe('degraded');
    expect(await Incident.countDocuments({ service: service._id })).toBe(0);

    // Failure 3 -> down, opens exactly 1 incident
    const check3 = await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);
    expect(check3.body.data.service.consecutiveFailures).toBe(3);
    expect(check3.body.data.service.currentStatus).toBe('down');
    expect(check3.body.data.incidentAction).toBe('auto_opened');
    expect(check3.body.data.incident.status).toBe('open');
    expect(await Incident.countDocuments({ service: service._id, status: 'open' })).toBe(1);

    // Failure 4 -> remains down, does NOT open duplicate incident
    const check4 = await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);
    expect(check4.body.data.service.consecutiveFailures).toBe(4);
    expect(check4.body.data.incidentAction).toBeNull();
    expect(await Incident.countDocuments({ service: service._id, status: 'open' })).toBe(1);

    // Recovery -> resets failures, sets status up, auto-resolves incident with durationMs
    axiosSpy.mockResolvedValue({ status: 200 });
    const recovery = await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);
    expect(recovery.body.data.service.consecutiveFailures).toBe(0);
    expect(recovery.body.data.service.currentStatus).toBe('up');
    expect(recovery.body.data.incidentAction).toBe('auto_resolved');
    expect(recovery.body.data.incident.status).toBe('resolved');
    expect(recovery.body.data.incident.durationMs).toBeGreaterThanOrEqual(0);
    expect(
      recovery.body.data.incident.timeline.some((entry) => entry.type === 'auto_resolved')
    ).toBe(true);

    // A subsequent 3-failure outage opens a second distinct incident after the first resolved
    axiosSpy.mockResolvedValue({ status: 500 });
    await executeServiceCheck(service._id);
    await executeServiceCheck(service._id);
    await executeServiceCheck(service._id);

    expect(await Incident.countDocuments({ service: service._id })).toBe(2);
    expect(await Incident.countDocuments({ service: service._id, status: 'open' })).toBe(1);
    expect(await Incident.countDocuments({ service: service._id, status: 'resolved' })).toBe(1);
  });

  it('never creates duplicate open incidents under concurrent race conditions', async () => {
    const { token } = await registerTestUser(app);
    const { service } = await createTestService(app, token, {
      name: 'Race Target API',
    });

    // Put service at 2 consecutive failures so the next batch of concurrent checks crosses threshold
    await Service.findByIdAndUpdate(service._id, {
      $set: { consecutiveFailures: 2, currentStatus: 'degraded' },
    });

    const axiosSpy = jest.spyOn(axios, 'get').mockRejectedValue(new Error('ECONNREFUSED'));

    const concurrentFailures = Array.from({ length: 6 }, () => executeServiceCheck(service._id));
    await Promise.all(concurrentFailures);

    const openIncidents = await Incident.find({ service: service._id, status: 'open' });
    expect(openIncidents).toHaveLength(1);

    // Also verify concurrent recoveries produce only one auto_resolved timeline event
    axiosSpy.mockResolvedValue({ status: 200 });
    const concurrentRecoveries = Array.from({ length: 4 }, () => executeServiceCheck(service._id));
    await Promise.all(concurrentRecoveries);

    const resolvedIncident = await Incident.findById(openIncidents[0]._id);
    expect(resolvedIncident.status).toBe('resolved');
    const resolvedEvents = resolvedIncident.timeline.filter(
      (item) => item.type === 'auto_resolved'
    );
    expect(resolvedEvents).toHaveLength(1);
  });

  it('rejects reopening a resolved incident when another incident for the service is open', async () => {
    const { token } = await registerTestUser(app);
    const { service } = await createTestService(app, token, {
      name: 'Reopen Conflict API',
    });

    jest.spyOn(axios, 'get').mockResolvedValue({ status: 500 });
    await executeServiceCheck(service._id);
    await executeServiceCheck(service._id);
    const firstTrigger = await executeServiceCheck(service._id);
    const resolvedIncidentId = firstTrigger.incident._id;

    const resolveRes = await request(app)
      .patch(`/api/incidents/${resolvedIncidentId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'resolved' });
    expect(resolveRes.status).toBe(200);

    await executeServiceCheck(service._id);
    await executeServiceCheck(service._id);
    const secondTrigger = await executeServiceCheck(service._id);
    expect(secondTrigger.incident.status).toBe('open');

    const reopenRes = await request(app)
      .patch(`/api/incidents/${resolvedIncidentId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'open' });

    expect(reopenRes.status).toBe(409);
    expect(await Incident.countDocuments({ service: service._id, status: 'open' })).toBe(1);
  });

  it('counts Axios timeouts as failed checks and opens a critical incident after 3', async () => {
    const { token } = await registerTestUser(app);
    const { service } = await createTestService(app, token, {
      name: 'Timeout Target API',
    });

    const timeoutError = new Error('timeout of 3000ms exceeded');
    timeoutError.code = 'ECONNABORTED';
    jest.spyOn(axios, 'get').mockRejectedValue(timeoutError);

    const check1 = await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);
    expect(check1.body.data.service.consecutiveFailures).toBe(1);
    expect(check1.body.data.service.lastError).toContain('ECONNABORTED');

    const check2 = await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);
    expect(check2.body.data.service.consecutiveFailures).toBe(2);
    expect(check2.body.data.incidentAction).toBeNull();

    const check3 = await request(app)
      .post(`/api/services/${service._id}/check`)
      .set('Authorization', `Bearer ${token}`);
    expect(check3.body.data.service.consecutiveFailures).toBe(3);
    expect(check3.body.data.incidentAction).toBe('auto_opened');
    expect(check3.body.data.incident.status).toBe('open');
    expect(check3.body.data.incident.severity).toBe('critical');
  });

  it('supports timeline notes, manual status updates, and postmortem saving', async () => {
    const { token } = await registerTestUser(app);
    const { service } = await createTestService(app, token, { name: 'Billing Worker' });

    jest.spyOn(axios, 'get').mockResolvedValue({ status: 502 });
    await executeServiceCheck(service._id);
    await executeServiceCheck(service._id);
    const triggerRes = await executeServiceCheck(service._id);
    const incidentId = triggerRes.incident._id;

    // Add timeline note
    const noteRes = await request(app)
      .post(`/api/incidents/${incidentId}/notes`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'Investigating upstream 502 responses on EU-West gateway.' });
    expect(noteRes.status).toBe(201);
    expect(
      noteRes.body.data.incident.timeline.some(
        (item) => item.type === 'note' && item.message.includes('EU-West')
      )
    ).toBe(true);

    // Manually resolve incident
    const resolveRes = await request(app)
      .patch(`/api/incidents/${incidentId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'resolved', severity: 'medium', note: 'Rolled back bad deploy' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.incident.status).toBe('resolved');
    expect(resolveRes.body.data.incident.severity).toBe('medium');

    // Save postmortem
    const pmRes = await request(app)
      .put(`/api/incidents/${incidentId}/postmortem`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        rootCause: 'Upstream connection pool exhaustion after v2.4 deploy.',
        impact: 'Checkout degraded for ~4 minutes.',
        resolution: 'Rolled back deployment and increased pool limit.',
        prevention: 'Add pool saturation alert and canary traffic split.',
      });
    expect(pmRes.status).toBe(200);
    expect(pmRes.body.data.incident.postmortem.rootCause).toContain('pool exhaustion');
    expect(pmRes.body.data.incident.postmortem.updatedAt).toBeTruthy();
  });
});
