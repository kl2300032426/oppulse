export const STATUSES = ['open', 'investigating', 'identified', 'monitoring', 'resolved'];
export const SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
export const ENVIRONMENTS = ['production', 'staging', 'development'];

export const SEVERITY_LABELS = {
  SEV1: 'SEV1 - Critical',
  SEV2: 'SEV2 - Major',
  SEV3: 'SEV3 - Minor',
  SEV4: 'SEV4 - Low',
};

export const capitalize = (s = '') => s.charAt(0).toUpperCase() + s.slice(1);

/** "5 minutes ago", "2 days ago" ... */
export function timeAgo(date, now = Date.now()) {
  if (!date) return '';
  const seconds = Math.round((now - new Date(date).getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [name, size] of units) {
    const value = Math.floor(seconds / size);
    if (value >= 1) return `${value} ${name}${value > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}

/** 75 -> "1h 15m", 30 -> "30m", null -> "-" */
export function formatMinutes(minutes) {
  if (minutes === null || minutes === undefined) return '-';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h < 24) return m ? `${h}h ${m}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh ? `${d}d ${rh}h` : `${d}d`;
}

export function formatDateTime(date) {
  if (!date) return '';
  return new Date(date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
