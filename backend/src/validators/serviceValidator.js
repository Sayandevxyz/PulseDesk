const { z } = require('zod');
const { isValidObjectId } = require('../utils/formatters');

const httpUrlSchema = z
  .string({ required_error: 'URL is required' })
  .trim()
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must be a valid http:// or https:// endpoint');

const objectIdSchema = z
  .string()
  .refine((value) => isValidObjectId(value), 'Invalid resource identifier');

const serviceIdParamSchema = z.object({
  id: objectIdSchema,
});

const createServiceSchema = z.object({
  name: z
    .string({ required_error: 'Service name is required' })
    .trim()
    .min(2, 'Service name must be at least 2 characters')
    .max(100, 'Service name must be at most 100 characters'),
  url: httpUrlSchema,
  intervalSeconds: z.coerce
    .number({ invalid_type_error: 'Interval must be a number' })
    .int('Interval must be a whole number of seconds')
    .min(10, 'Interval must be at least 10 seconds')
    .max(3600, 'Interval must be at most 3600 seconds')
    .default(60),
  expectedStatus: z.coerce
    .number({ invalid_type_error: 'Expected status must be a number' })
    .int('Expected status must be a valid HTTP status code')
    .min(100, 'Expected status must be between 100 and 599')
    .max(599, 'Expected status must be between 100 and 599')
    .default(200),
  timeoutMs: z.coerce
    .number({ invalid_type_error: 'Timeout must be a number' })
    .int('Timeout must be a whole number of milliseconds')
    .min(500, 'Timeout must be at least 500ms')
    .max(30000, 'Timeout must be at most 30000ms')
    .default(5000),
  isActive: z.boolean().optional().default(true),
});

const updateServiceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Service name must be at least 2 characters')
      .max(100, 'Service name must be at most 100 characters')
      .optional(),
    url: httpUrlSchema.optional(),
    intervalSeconds: z.coerce
      .number()
      .int('Interval must be a whole number of seconds')
      .min(10, 'Interval must be at least 10 seconds')
      .max(3600, 'Interval must be at most 3600 seconds')
      .optional(),
    expectedStatus: z.coerce
      .number()
      .int('Expected status must be a valid HTTP status code')
      .min(100, 'Expected status must be between 100 and 599')
      .max(599, 'Expected status must be between 100 and 599')
      .optional(),
    timeoutMs: z.coerce
      .number()
      .int('Timeout must be a whole number of milliseconds')
      .min(500, 'Timeout must be at least 500ms')
      .max(30000, 'Timeout must be at most 30000ms')
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

const listServicesQuerySchema = z.object({
  status: z.enum(['unknown', 'up', 'degraded', 'down']).optional(),
  search: z.string().trim().max(100).optional(),
});

const checksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['up', 'down']).optional(),
});

module.exports = {
  serviceIdParamSchema,
  createServiceSchema,
  updateServiceSchema,
  listServicesQuerySchema,
  checksQuerySchema,
};
