import { describe, expect, test } from 'vitest';
import { formatMinutes, timeAgo } from '../utils/format';
import { validateIncident } from '../utils/validation';

describe('formatMinutes', () => {
  test.each([
    [null, '-'],
    [0, '0m'],
    [45, '45m'],
    [60, '1h'],
    [75, '1h 15m'],
    [1440, '1d'],
    [1500, '1d 1h'],
  ])('%s -> %s', (input, expected) => {
    expect(formatMinutes(input)).toBe(expected);
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-01-10T12:00:00Z').getTime();
  test('recent times', () => {
    expect(timeAgo(new Date(now - 10_000), now)).toBe('just now');
    expect(timeAgo(new Date(now - 5 * 60_000), now)).toBe('5 minutes ago');
    expect(timeAgo(new Date(now - 60 * 60_000), now)).toBe('1 hour ago');
    expect(timeAgo(new Date(now - 3 * 86_400_000), now)).toBe('3 days ago');
  });
});

describe('validateIncident', () => {
  const good = { title: 'API is down', service: 'payments-api', description: '', severity: 'SEV1' };

  test('valid input has no errors', () => {
    expect(validateIncident(good)).toEqual({});
  });

  test('catches short title, bad service and bad severity', () => {
    const errors = validateIncident({ ...good, title: 'abc', service: 'my service', severity: 'X' });
    expect(Object.keys(errors).sort()).toEqual(['service', 'severity', 'title']);
  });
});
