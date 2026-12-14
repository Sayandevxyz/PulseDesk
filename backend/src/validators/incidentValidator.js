const { z } = require('zod');
const { isValidObjectId } = require('../utils/formatters');

const objectIdSchema = z
  .string()
  .refine((value) => isValidObjectId(value), 'Invalid resource identifier');

const incidentIdParamSchema = z.object({
  id: objectIdSchema,
});

const listIncidentsQuerySchema = z.object({
  status: z.enum(['open', 'resolved']).optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  serviceId: objectIdSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const addNoteSchema = z.object({
  message: z
    .string({ required_error: 'Note message is required' })
    .trim()
    .min(1, 'Note message cannot be empty')
    .max(1000, 'Note message must be at most 1000 characters'),
});

const updateIncidentStatusSchema = z.object({
  status: z.enum(['open', 'resolved'], {
    required_error: 'Status must be open or resolved',
  }),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  note: z.string().trim().max(500).optional(),
});

const savePostmortemSchema = z.object({
  rootCause: z
    .string({ required_error: 'Root cause is required' })
    .trim()
    .min(1, 'Root cause cannot be empty')
    .max(4000, 'Root cause must be at most 4000 characters'),
  impact: z.string().trim().max(4000, 'Impact must be at most 4000 characters').default(''),
  resolution: z
    .string({ required_error: 'Resolution is required' })
    .trim()
    .min(1, 'Resolution cannot be empty')
    .max(4000, 'Resolution must be at most 4000 characters'),
  prevention: z.string().trim().max(4000, 'Prevention must be at most 4000 characters').default(''),
});

module.exports = {
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  addNoteSchema,
  updateIncidentStatusSchema,
  savePostmortemSchema,
};
