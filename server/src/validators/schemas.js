// All request shapes the API accepts. If a request does not match,
// the validate() middleware rejects it before any controller runs.
const { z } = require('zod');
const { STATUSES, SEVERITIES, ENVIRONMENTS } = require('../utils/incidentRules');

// Trim and lowercase FIRST, then check the email format.
const email = z.string().trim().toLowerCase().max(120).pipe(z.email('Enter a valid email'));

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid id');

// ---------- Auth ----------
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters') // bcrypt limit
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/\d/, 'Password must contain a number'),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

// ---------- Incidents ----------
// Field rules shared by "create" and "update".
const fields = {
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(120),
  description: z.string().trim().max(2000),
  service: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'Service is required')
    .max(60)
    .regex(/^[a-z0-9][a-z0-9-_.]*$/, 'Use letters, numbers, - _ or . (e.g. payments-api)'),
  environment: z.enum(ENVIRONMENTS),
  severity: z.enum(SEVERITIES, { error: 'Severity must be SEV1, SEV2, SEV3 or SEV4' }),
  assignee: objectId.nullable(),
};

const createIncidentSchema = z.object({
  title: fields.title,
  description: fields.description.optional().default(''),
  service: fields.service,
  environment: fields.environment.optional().default('production'),
  severity: fields.severity,
  assignee: fields.assignee.optional(),
});

// PATCH: every field optional and NO defaults (a default here would
// silently overwrite saved data). At least one field must be sent.
// Status is not here on purpose: it has its own endpoint and rules.
const updateIncidentSchema = z
  .object({
    title: fields.title.optional(),
    description: fields.description.optional(),
    service: fields.service.optional(),
    environment: fields.environment.optional(),
    severity: fields.severity.optional(),
    assignee: fields.assignee.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: 'Send at least one field to update' });

const changeStatusSchema = z
  .object({
    status: z.enum(STATUSES),
    note: z.string().trim().max(1000).optional().default(''),
  })
  .refine((d) => d.status !== 'resolved' || d.note.length >= 5, {
    message: 'A resolution note (at least 5 characters) is required to resolve an incident',
    path: ['note'],
  });

const addNoteSchema = z.object({
  message: z.string().trim().min(1, 'Note cannot be empty').max(1000),
});

const listIncidentsQuerySchema = z.object({
  status: z.enum([...STATUSES, 'active']).optional(),
  severity: z.enum(SEVERITIES).optional(),
  environment: z.enum(ENVIRONMENTS).optional(),
  assignee: z.union([objectId, z.literal('me'), z.literal('unassigned')]).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  sort: z.enum(['newest', 'oldest', 'severity']).default('newest'),
});

const idParamSchema = z.object({ id: objectId });

module.exports = {
  registerSchema,
  loginSchema,
  createIncidentSchema,
  updateIncidentSchema,
  changeStatusSchema,
  addNoteSchema,
  listIncidentsQuerySchema,
  idParamSchema,
};
