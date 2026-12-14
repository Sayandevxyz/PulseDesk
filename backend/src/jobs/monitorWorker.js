const cron = require('node-cron');
const Service = require('../models/Service');
const env = require('../config/env');
const { executeServiceCheck } = require('../services/checkService');

const inFlightServiceIds = new Set();
let scheduledTask = null;

/**
 * Queries active services whose interval has elapsed and runs health checks concurrently
 * while preventing overlapping checks for the same service.
 *
 * @returns {Promise<{ checkedCount: number, failedCount: number }>}
 */
async function runDueChecks() {
  const nowMs = Date.now();
  const activeServices = await Service.find({ isActive: true });

  const dueServices = activeServices.filter((service) => {
    const serviceId = String(service._id);
    if (inFlightServiceIds.has(serviceId)) {
      return false;
    }
    if (!service.lastCheckedAt) {
      return true;
    }
    const elapsedMs = nowMs - service.lastCheckedAt.getTime();
    return elapsedMs >= service.intervalSeconds * 1000;
  });

  if (dueServices.length === 0) {
    return { checkedCount: 0, failedCount: 0 };
  }

  let failedCount = 0;

  await Promise.allSettled(
    dueServices.map(async (service) => {
      const serviceId = String(service._id);
      inFlightServiceIds.add(serviceId);
      try {
        const result = await executeServiceCheck(service);
        if (result.check.status === 'down') {
          failedCount += 1;
        }
      } catch (err) {
        failedCount += 1;
        if (env.nodeEnv !== 'test') {
          console.error(`[MonitorWorker] Failed check for service ${serviceId}:`, err.message);
        }
      } finally {
        inFlightServiceIds.delete(serviceId);
      }
    })
  );

  return { checkedCount: dueServices.length, failedCount };
}

/**
 * Starts the node-cron background monitoring worker if not already running.
 *
 * @returns {import('node-cron').ScheduledTask}
 */
function startMonitorWorker() {
  if (scheduledTask) {
    return scheduledTask;
  }

  scheduledTask = cron.schedule(env.workerCron, () => {
    runDueChecks().catch((err) => {
      if (env.nodeEnv !== 'test') {
        console.error('[MonitorWorker] Cron tick error:', err);
      }
    });
  });

  return scheduledTask;
}

/**
 * Stops the background monitoring cron worker cleanly.
 */
function stopMonitorWorker() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
  inFlightServiceIds.clear();
}

module.exports = {
  runDueChecks,
  startMonitorWorker,
  stopMonitorWorker,
};
