const { z } = require('zod');

const dashboardStatsQuerySchema = z.object({
  window: z.enum(['24h', '7d', '30d']).default('24h'),
});

module.exports = {
  dashboardStatsQuerySchema,
};
