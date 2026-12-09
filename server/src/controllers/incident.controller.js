const Incident = require('../models/Incident');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { canTransition, allowedNextStatuses } = require('../utils/incidentRules');

const USER_FIELDS = 'name email role';
const POPULATE = [
  { path: 'reporter', select: USER_FIELDS },
  { path: 'assignee', select: USER_FIELDS },
  { path: 'timeline.author', select: USER_FIELDS },
];

// ---------- helpers ----------

function publicUser(u) {
  if (!u) return null;
  if (!u.name) return { id: String(u._id || u) }; // not populated
  return { id: String(u._id), name: u.name, email: u.email };
}

/** Converts a Mongo document into the JSON shape the client uses. */
function serialize(incident, { withTimeline = false } = {}) {
  const out = {
    id: String(incident._id),
    title: incident.title,
    description: incident.description,
    service: incident.service,
    environment: incident.environment,
    severity: incident.severity,
    status: incident.status,
    reporter: publicUser(incident.reporter),
    assignee: publicUser(incident.assignee),
    resolvedAt: incident.resolvedAt,
    resolutionNote: incident.resolutionNote,
    allowedNextStatuses: allowedNextStatuses(incident.status),
    createdAt: incident.createdAt,
    updatedAt: incident.updatedAt,
  };
  if (withTimeline) {
    out.timeline = incident.timeline
      .map((t) => ({
        id: String(t._id),
        type: t.type,
        message: t.message,
        from: t.from,
        to: t.to,
        author: publicUser(t.author),
        createdAt: t.createdAt,
      }))
      .reverse(); // newest first
  }
  return out;
}

/** Escapes user text so it is matched literally inside a RegExp. */
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findIncidentOr404(id) {
  const incident = await Incident.findById(id);
  if (!incident) throw ApiError.notFound('Incident not found');
  return incident;
}

async function assertUserExists(id) {
  if (id && !(await User.exists({ _id: id }))) {
    throw ApiError.badRequest('Assignee does not exist', [{ field: 'assignee', message: 'User not found' }]);
  }
}

async function sendIncident(res, id, status = 200) {
  const fresh = await Incident.findById(id).populate(POPULATE);
  res.status(status).json({ success: true, data: serialize(fresh, { withTimeline: true }) });
}

// ---------- handlers ----------

// GET /api/incidents
async function listIncidents(req, res) {
  const { status, severity, environment, assignee, q, page, limit, sort } = req.valid.query;

  const filter = {};
  if (status === 'active') filter.status = { $ne: 'resolved' };
  else if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (environment) filter.environment = environment;
  if (assignee === 'me') filter.assignee = req.user._id;
  else if (assignee === 'unassigned') filter.assignee = null;
  else if (assignee) filter.assignee = assignee;
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: pattern }, { service: pattern }];
  }

  const sortBy = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    severity: { severity: 1, createdAt: -1 }, // "SEV1" sorts before "SEV2"
  }[sort];

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .sort(sortBy)
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-timeline')
      .populate(POPULATE.slice(0, 2)),
    Incident.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items.map((i) => serialize(i)),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

// POST /api/incidents
async function createIncident(req, res) {
  const body = req.valid.body;
  await assertUserExists(body.assignee);

  const incident = await Incident.create({
    ...body,
    assignee: body.assignee || null,
    reporter: req.user._id,
    timeline: [{ type: 'created', message: 'Incident reported', to: 'open', author: req.user._id }],
  });

  await sendIncident(res, incident._id, 201);
}

// GET /api/incidents/:id
async function getIncident(req, res) {
  const incident = await Incident.findById(req.valid.params.id).populate(POPULATE);
  if (!incident) throw ApiError.notFound('Incident not found');
  res.json({ success: true, data: serialize(incident, { withTimeline: true }) });
}

// PATCH /api/incidents/:id   (details + assignee; NOT status)
async function updateIncident(req, res) {
  const incident = await findIncidentOr404(req.valid.params.id);
  const changes = req.valid.body;

  if ('assignee' in changes) {
    const newAssignee = changes.assignee || null;
    const oldAssignee = incident.assignee ? String(incident.assignee) : null;
    if (newAssignee !== oldAssignee) {
      await assertUserExists(newAssignee);
      const who = newAssignee ? await User.findById(newAssignee) : null;
      incident.assignee = newAssignee;
      incident.timeline.push({
        type: 'assignment',
        message: who ? `Assigned to ${who.name}` : 'Unassigned',
        author: req.user._id,
      });
    }
    delete changes.assignee;
  }

  const changedFields = [];
  for (const [key, value] of Object.entries(changes)) {
    if (incident[key] !== value) {
      incident[key] = value;
      changedFields.push(key);
    }
  }
  if (changedFields.length) {
    incident.timeline.push({
      type: 'update',
      message: `Updated ${changedFields.join(', ')}`,
      author: req.user._id,
    });
  }

  await incident.save();
  await sendIncident(res, incident._id);
}

// PATCH /api/incidents/:id/status
async function changeStatus(req, res) {
  const incident = await findIncidentOr404(req.valid.params.id);
  const { status, note } = req.valid.body;
  const from = incident.status;

  if (from === status) {
    throw ApiError.unprocessable(`Incident is already "${status}"`);
  }
  if (!canTransition(from, status)) {
    throw ApiError.unprocessable(`Cannot move from "${from}" to "${status}"`, {
      allowed: allowedNextStatuses(from),
    });
  }

  incident.status = status;
  if (status === 'resolved') {
    incident.resolvedAt = new Date();
    incident.resolutionNote = note;
  } else if (from === 'resolved') {
    // Reopened: the old resolution no longer applies.
    incident.resolvedAt = null;
    incident.resolutionNote = '';
  }
  incident.timeline.push({ type: 'status_change', from, to: status, message: note, author: req.user._id });

  await incident.save();
  await sendIncident(res, incident._id);
}

// POST /api/incidents/:id/notes
async function addNote(req, res) {
  const incident = await findIncidentOr404(req.valid.params.id);
  incident.timeline.push({ type: 'note', message: req.valid.body.message, author: req.user._id });
  await incident.save();
  await sendIncident(res, incident._id, 201);
}

// DELETE /api/incidents/:id   (reporter or admin only)
async function deleteIncident(req, res) {
  const incident = await findIncidentOr404(req.valid.params.id);
  const isOwner = String(incident.reporter) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw ApiError.forbidden('Only the reporter or an admin can delete this incident');
  }
  await incident.deleteOne();
  res.status(204).end();
}

module.exports = {
  listIncidents,
  createIncident,
  getIncident,
  updateIncident,
  changeStatus,
  addNote,
  deleteIncident,
  // exported for unit tests
  _internal: { escapeRegex, serialize },
};
