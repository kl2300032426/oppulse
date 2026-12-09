// Business rules for incidents. Kept as plain functions with no database
// code, so they are easy to read and easy to unit test.

const STATUSES = ['open', 'investigating', 'identified', 'monitoring', 'resolved'];
const SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
const ENVIRONMENTS = ['production', 'staging', 'development'];

// Which status can move to which. This follows a normal incident lifecycle:
// open -> investigating -> identified -> monitoring -> resolved.
// Any active incident can be resolved directly (e.g. a false alarm),
// "monitoring" can fall back to "investigating" if the fix did not work,
// and a resolved incident can be reopened.
const TRANSITIONS = {
  open: ['investigating', 'resolved'],
  investigating: ['identified', 'resolved'],
  identified: ['monitoring', 'resolved'],
  monitoring: ['resolved', 'investigating'],
  resolved: ['investigating'],
};

function canTransition(from, to) {
  return Boolean(TRANSITIONS[from] && TRANSITIONS[from].includes(to));
}

function allowedNextStatuses(from) {
  return TRANSITIONS[from] ? [...TRANSITIONS[from]] : [];
}

/**
 * Mean Time To Resolve, in minutes, for a list of incidents.
 * Only incidents that have both createdAt and resolvedAt count.
 * Returns null when there is nothing to measure.
 */
function meanTimeToResolveMinutes(incidents) {
  const durations = incidents
    .filter((i) => i.createdAt && i.resolvedAt)
    .map((i) => new Date(i.resolvedAt).getTime() - new Date(i.createdAt).getTime())
    .filter((ms) => ms >= 0);

  if (durations.length === 0) return null;
  const avgMs = durations.reduce((sum, ms) => sum + ms, 0) / durations.length;
  return Math.round(avgMs / 60000);
}

module.exports = {
  STATUSES,
  SEVERITIES,
  ENVIRONMENTS,
  TRANSITIONS,
  canTransition,
  allowedNextStatuses,
  meanTimeToResolveMinutes,
};
