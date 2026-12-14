const axios = require('axios');
const Service = require('../src/models/Service');
const Check = require('../src/models/Check');
const Incident = require('../src/models/Incident');
const User = require('../src/models/User');
const { runDueChecks } = require('../src/jobs/monitorWorker');

describe('Background Monitor Worker (runDueChecks)', () => {
  it('checks due active services and skips paused or recently checked services', async () => {
    const user = await User.create({
      name: 'Worker Tester',
      email: 'worker@pulsedesk.test',
      password: 'Password123!',
    });

    const dueService = await Service.create({
      name: 'Due API',
      url: 'https://due.example.com/health',
      intervalSeconds: 30,
      expectedStatus: 200,
      timeoutMs: 3000,
      owner: user._id,
      isActive: true,
      lastCheckedAt: null,
    });

    const recentService = await Service.create({
      name: 'Recent API',
      url: 'https://recent.example.com/health',
      intervalSeconds: 300,
      expectedStatus: 200,
      timeoutMs: 3000,
      owner: user._id,
      isActive: true,
      lastCheckedAt: new Date(),
    });

    const pausedService = await Service.create({
      name: 'Paused API',
      url: 'https://paused.example.com/health',
      intervalSeconds: 10,
      expectedStatus: 200,
      timeoutMs: 3000,
      owner: user._id,
      isActive: false,
      lastCheckedAt: null,
    });

    const axiosSpy = jest.spyOn(axios, 'get').mockResolvedValue({ status: 200 });

    const run1 = await runDueChecks();
    expect(run1.checkedCount).toBe(1);
    expect(run1.failedCount).toBe(0);
    expect(axiosSpy).toHaveBeenCalledTimes(1);
    expect(await Check.countDocuments({ service: dueService._id })).toBe(1);
    expect(await Check.countDocuments({ service: recentService._id })).toBe(0);
    expect(await Check.countDocuments({ service: pausedService._id })).toBe(0);

    // Immediately running again skips dueService because intervalSeconds (30s) has not elapsed
    const run2 = await runDueChecks();
    expect(run2.checkedCount).toBe(0);
  });

  it('auto-opens an incident when worker observes 3 due failures', async () => {
    const user = await User.create({
      name: 'Worker Incident Tester',
      email: 'worker-inc@pulsedesk.test',
      password: 'Password123!',
    });

    const service = await Service.create({
      name: 'Worker Failing Service',
      url: 'https://failing.example.com/health',
      intervalSeconds: 10,
      expectedStatus: 200,
      timeoutMs: 3000,
      owner: user._id,
      isActive: true,
      lastCheckedAt: null,
    });

    jest.spyOn(axios, 'get').mockResolvedValue({ status: 500 });

    for (let i = 0; i < 3; i += 1) {
      await Service.findByIdAndUpdate(service._id, {
        $set: { lastCheckedAt: new Date(Date.now() - 20000) },
      });
      await runDueChecks();
    }

    const updated = await Service.findById(service._id);
    expect(updated.currentStatus).toBe('down');
    expect(updated.consecutiveFailures).toBe(3);
    expect(await Incident.countDocuments({ service: service._id, status: 'open' })).toBe(1);
  });
});
