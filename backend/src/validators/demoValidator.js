const { z } = require('zod');

const setFlakyModeSchema = z.object({
  mode: z.enum(['up', 'down', 'flaky'], {
    errorMap: () => ({ message: 'Mode must be one of: up, down, flaky' }),
  }),
});

module.exports = {
  setFlakyModeSchema,
};
