const {
  canTransition,
  allowedNextStatuses,
  meanTimeToResolveMinutes,
  STATUSES,
} = require('../../src/utils/incidentRules');

describe('incident status rules', () => {
  test.each([
    ['open', 'investigating'],
    ['open', 'resolved'],
    ['investigating', 'identified'],
    ['identified', 'monitoring'],
    ['monitoring', 'resolved'],
    ['monitoring', 'investigating'],
    ['resolved', 'investigating'],
  ])('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  test.each([
    ['open', 'monitoring'],
    ['open', 'open'],
    ['resolved', 'open'],
    ['resolved', 'monitoring'],
    ['investigating', 'open'],
    ['unknown', 'open'],
  ])('blocks %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  test('every status has at least one next status', () => {
    STATUSES.forEach((s) => expect(allowedNextStatuses(s).length).toBeGreaterThan(0));
  });

  test('allowedNextStatuses returns a copy, not the internal array', () => {
    const list = allowedNextStatuses('open');
    list.push('hacked');
    expect(allowedNextStatuses('open')).not.toContain('hacked');
  });
});

describe('meanTimeToResolveMinutes', () => {
  const t0 = new Date('2026-01-01T00:00:00Z');
  const plus = (min) => new Date(t0.getTime() + min * 60000);

  test('returns null for an empty list', () => {
    expect(meanTimeToResolveMinutes([])).toBeNull();
  });

  test('averages resolve times in minutes', () => {
    const incidents = [
      { createdAt: t0, resolvedAt: plus(30) },
      { createdAt: t0, resolvedAt: plus(90) },
    ];
    expect(meanTimeToResolveMinutes(incidents)).toBe(60);
  });

  test('ignores incidents without resolvedAt and bad data', () => {
    const incidents = [
      { createdAt: t0, resolvedAt: plus(10) },
      { createdAt: t0, resolvedAt: null },
      { createdAt: plus(50), resolvedAt: t0 }, // negative duration
    ];
    expect(meanTimeToResolveMinutes(incidents)).toBe(10);
  });
});
