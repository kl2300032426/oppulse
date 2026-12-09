const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const { config } = require('../config/env');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const s = require('../validators/schemas');
const auth = require('../controllers/auth.controller');
const incidents = require('../controllers/incident.controller');
const stats = require('../controllers/stats.controller');

const router = Router();

// Slow down password guessing: 20 auth requests per 15 min per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => config.isTest,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Try again later.' } },
});

router.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));

// ---- Auth ----
router.post('/auth/register', authLimiter, validate(s.registerSchema), auth.register);
router.post('/auth/login', authLimiter, validate(s.loginSchema), auth.login);
router.get('/auth/me', protect, auth.me);
router.get('/users', protect, auth.listUsers);

// ---- Incidents (all need login) ----
const byId = validate(s.idParamSchema, 'params');

router.get('/incidents', protect, validate(s.listIncidentsQuerySchema, 'query'), incidents.listIncidents);
router.post('/incidents', protect, validate(s.createIncidentSchema), incidents.createIncident);
router.get('/incidents/:id', protect, byId, incidents.getIncident);
router.patch('/incidents/:id', protect, byId, validate(s.updateIncidentSchema), incidents.updateIncident);
router.patch('/incidents/:id/status', protect, byId, validate(s.changeStatusSchema), incidents.changeStatus);
router.post('/incidents/:id/notes', protect, byId, validate(s.addNoteSchema), incidents.addNote);
router.delete('/incidents/:id', protect, byId, incidents.deleteIncident);

// ---- Dashboard ----
router.get('/stats/summary', protect, stats.summary);

module.exports = router;
