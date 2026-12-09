import { SEVERITIES } from './format';

/** Same rules as the server, so users see mistakes before submitting. */
export function validateIncident(values) {
  const errors = {};
  if (values.title.trim().length < 5) errors.title = 'Title must be at least 5 characters';
  else if (values.title.trim().length > 120) errors.title = 'Title must be at most 120 characters';
  const service = values.service.trim().toLowerCase();
  if (service.length < 2) errors.service = 'Service is required';
  else if (!/^[a-z0-9][a-z0-9-_.]*$/.test(service)) errors.service = 'Use letters, numbers, - _ or . (e.g. payments-api)';
  if (values.description.length > 2000) errors.description = 'Description must be at most 2000 characters';
  if (!SEVERITIES.includes(values.severity)) errors.severity = 'Pick a severity';
  return errors;
}
