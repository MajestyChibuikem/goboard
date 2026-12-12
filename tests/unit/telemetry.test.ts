import { describe, it, expect } from 'vitest';
import {
  normalizeTrackedPath,
  sanitizeTrackBody,
  lagosDayHour,
  dailyIncrements,
  summarizeVisits,
  lastDays,
  routeKey,
  ROUTE_BY_KEY,
  formatDuration,
  MAX_DURATION_MS,
  TRACKED_ROUTES,
  sanitizeClientErrors,
} from '../../shared/telemetry';

const SID = 'abcdef0123456789abcdef01';

describe('normalizeTrackedPath', () => {
  it('maps real paths to route patterns', () => {
    expect(normalizeTrackedPath('/')).toBe('/');
    expect(normalizeTrackedPath('/browse/')).toBe('/browse');
    expect(normalizeTrackedPath('/u/majesty')).toBe('/u/:handle');
    expect(normalizeTrackedPath('/project/my-app?x=1')).toBe('/project/:id');
    expect(normalizeTrackedPath('/writing/abc')).toBe('/writing/:id');
  });

  it('ignores routes we do not count', () => {
    expect(normalizeTrackedPath('/nope')).toBeNull();
    expect(normalizeTrackedPath('/u/')).toBeNull();
    expect(normalizeTrackedPath('/u/a/b')).toBeNull();
  });
});

describe('sanitizeTrackBody', () => {
  it('accepts valid events (JSON string or object)', () => {
    const body = { sid: SID, events: [{ t: 'view', path: '/browse' }, { t: 'time', path: '/u/:handle', ms: 5000 }] };
    expect(sanitizeTrackBody(JSON.stringify(body))).toEqual({ ...body, errors: [] });
    expect(sanitizeTrackBody(body)).toEqual({ ...body, errors: [] });
  });

  it('rejects bad session ids, raw paths and junk', () => {
    expect(sanitizeTrackBody({ sid: 'short', events: [{ t: 'view', path: '/' }] })).toBeNull();
    expect(sanitizeTrackBody({ sid: SID, events: [{ t: 'view', path: '/u/majesty' }] })).toBeNull();
    expect(sanitizeTrackBody('not json')).toBeNull();
    expect(sanitizeTrackBody({ sid: SID, events: [{ t: 'time', path: '/', ms: 200 }] })).toBeNull();
  });

  it('clamps long durations and caps events per request', () => {
    const r = sanitizeTrackBody({ sid: SID, events: [{ t: 'time', path: '/', ms: 9e9 }] });
    expect(r?.events[0]).toEqual({ t: 'time', path: '/', ms: MAX_DURATION_MS });
    const many = sanitizeTrackBody({ sid: SID, events: Array.from({ length: 20 }, () => ({ t: 'view', path: '/' })) });
    expect(many?.events).toHaveLength(5);
  });
});

describe('error reports', () => {
  it('accepts a report with no page events', () => {
    expect(sanitizeTrackBody({ sid: SID, events: [], errors: [{ area: 'projects', code: 'resource-exhausted' }] })).toEqual({
      sid: SID,
      events: [],
      errors: [{ area: 'projects', code: 'resource-exhausted' }],
    });
  });

  it('keeps only known areas and short codes, never free text', () => {
    expect(
      sanitizeClientErrors([
        { area: 'projects', code: 'permission-denied' },
        { area: 'made-up', code: 'unavailable' },
        { area: 'comment', code: 'Missing or insufficient permissions for user alice@example.com' },
        null,
      ])
    ).toEqual([
      { area: 'projects', code: 'permission-denied' },
      { area: 'comment', code: 'unknown' },
    ]);
    expect(sanitizeClientErrors('nope')).toEqual([]);
    expect(sanitizeClientErrors(Array.from({ length: 20 }, () => ({ area: 'votes', code: 'x' })))).toHaveLength(5);
  });

  it('still needs a valid session id', () => {
    expect(sanitizeTrackBody({ sid: 'short', events: [], errors: [{ area: 'projects', code: 'x' }] })).toBeNull();
    expect(sanitizeTrackBody({ sid: SID, events: [], errors: [] })).toBeNull();
  });
});

describe('daily counters', () => {
  it('uses Lagos time (UTC+1)', () => {
    expect(lagosDayHour(Date.parse('2026-12-08T23:30:00Z'))).toEqual({ day: '2026-12-09', hour: 0 });
  });

  it('builds increments for one request', () => {
    const inc = dailyIncrements(
      [
        { t: 'view', path: '/u/:handle' },
        { t: 'view', path: '/u/:handle' },
        { t: 'time', path: '/', ms: 4000 },
      ],
      true,
      14
    );
    expect(inc).toEqual({
      visits: 2,
      uniqueSessions: 1,
      totalDurationMs: 4000,
      durationSamples: 1,
      byHour: { '14': 2 },
      byPath: { u__handle: 2 },
    });
  });

  it('round-trips route keys', () => {
    for (const r of TRACKED_ROUTES) expect(ROUTE_BY_KEY[routeKey(r)]).toBe(r);
    expect(routeKey('/')).toBe('home');
  });
});

describe('summarizeVisits', () => {
  it('fills missing days and totals the range', () => {
    const range = lastDays(3, Date.parse('2026-12-08T12:00:00Z'));
    expect(range).toEqual(['2026-12-06', '2026-12-07', '2026-12-08']);
    const s = summarizeVisits(
      [
        { day: '2026-12-06', visits: 4, uniqueSessions: 2, totalDurationMs: 120000, durationSamples: 3, byHour: { '9': 4 }, byPath: { browse: 3, home: 1 } },
        { day: '2026-12-08', visits: 2, uniqueSessions: 1, totalDurationMs: 60000, durationSamples: 1, byHour: { '9': 1, '20': 1 }, byPath: { browse: 2, junk: 9 } },
        { day: '2026-11-01', visits: 99, uniqueSessions: 9, totalDurationMs: 0, durationSamples: 0, byHour: {}, byPath: {} },
      ],
      range
    );
    expect(s.visits).toBe(6);
    expect(s.sessions).toBe(3);
    expect(s.avgSessionMs).toBe(60000);
    expect(s.series.map((d) => d.visits)).toEqual([4, 0, 2]);
    expect(s.hours[9]).toBe(5);
    expect(s.hours[20]).toBe(1);
    expect(s.topPages).toEqual([
      { route: '/browse', views: 5 },
      { route: '/', views: 1 },
    ]);
  });

  it('formats durations', () => {
    expect(formatDuration(45000)).toBe('45s');
    expect(formatDuration(125000)).toBe('2m 5s');
    expect(formatDuration(3_660_000)).toBe('1h 1m');
  });
});
