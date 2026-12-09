const Incident = require('../models/Incident');
const { STATUSES, SEVERITIES, meanTimeToResolveMinutes } = require('../utils/incidentRules');

// Turns [{ _id: 'open', count: 3 }] into { open: 3, investigating: 0, ... }
function toCountMap(keys, rows) {
  const map = Object.fromEntries(keys.map((k) => [k, 0]));
  rows.forEach((r) => {
    if (r._id in map) map[r._id] = r.count;
  });
  return map;
}

// GET /api/stats/summary
async function summary(req, res) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [byStatus, activeBySeverity, resolvedLast30, myOpen, total] = await Promise.all([
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { status: { $ne: 'resolved' } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.find({ status: 'resolved', resolvedAt: { $gte: since } }).select('createdAt resolvedAt'),
    Incident.countDocuments({ assignee: req.user._id, status: { $ne: 'resolved' } }),
    Incident.countDocuments(),
  ]);

  const statusCounts = toCountMap(STATUSES, byStatus);

  res.json({
    success: true,
    data: {
      total,
      active: total - statusCounts.resolved,
      assignedToMe: myOpen,
      byStatus: statusCounts,
      activeBySeverity: toCountMap(SEVERITIES, activeBySeverity),
      resolvedLast30Days: resolvedLast30.length,
      mttrMinutesLast30Days: meanTimeToResolveMinutes(resolvedLast30),
    },
  });
}

module.exports = { summary, _internal: { toCountMap } };
