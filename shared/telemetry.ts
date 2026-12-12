// GoBoard's own visit counter (no third-party analytics). Shared by the browser
// tracker, /api/track and the /stats page so they agree on what is counted.
//
// Privacy: a random id per browser tab (never tied to an account), the route pattern
// (/u/:handle, never the handle itself), and a time-on-page number. No IPs, no
// user agents, no raw events are stored: only daily counters.

/** Routes we count, as patterns. Anything else (typos, 404s) is ignored. */
export const TRACKED_ROUTES = [
  '/',
  '/browse',
  '/leaderboard',
  '/lit-club',
  '/docs',
  '/stats',
  '/welcome',
  '/profile',
  '/admin',
  '/project/:id',
  '/writing/:id',
  '/u/:handle',
] as const;
export type TrackedRoute = (typeof TRACKED_ROUTES)[number];

export const MAX_EVENTS_PER_SESSION = 120;
export const MAX_EVENTS_PER_REQUEST = 5;
/** One page can't count for more than 30 minutes (a tab left open overnight). */
export const MAX_DURATION_MS = 30 * 60 * 1000;
export const MIN_DURATION_MS = 1000;
export const SID_RE = /^[a-z0-9]{16,40}$/;

const PARAM_ROUTES: { prefix: string; route: TrackedRoute }[] = [
  { prefix: '/project/', route: '/project/:id' },
  { prefix: '/writing/', route: '/writing/:id' },
  { prefix: '/u/', route: '/u/:handle' },
];

/** Turns a real pathname into the route pattern we count, or null if we don't count it. */
export function normalizeTrackedPath(pathname: string): TrackedRoute | null {
  if (typeof pathname !== 'string' || pathname.length > 300) return null;
  let p = pathname.split(/[?#]/)[0] || '/';
  if (p.length > 1) p = p.replace(/\/+$/, '');
  if ((TRACKED_ROUTES as readonly string[]).includes(p)) return p as TrackedRoute;
  for (const { prefix, route } of PARAM_ROUTES) {
    if (p.startsWith(prefix)) {
      const rest = p.slice(prefix.length);
      if (rest && !rest.includes('/')) return route;
    }
  }
  return null;
}

export type TrackEvent = { t: 'view'; path: TrackedRoute } | { t: 'time'; path: TrackedRoute; ms: number };

/**
 * Where a failed load or save happened. Reported to /api/track, which only logs it
 * (Vercel logs, "[client-error]"): no message text, user or page is sent.
 */
export const ERROR_AREAS = [
  'projects',
  'project',
  'votes',
  'vote',
  'favorites',
  'notifications',
  'comment',
  'comment-xp',
  'comment-notify',
] as const;
export type ErrorArea = (typeof ERROR_AREAS)[number];
export type ClientError = { area: ErrorArea; code: string };
export const MAX_ERRORS_PER_REQUEST = 5;
const ERROR_CODE_RE = /^[a-z0-9-]{1,40}$/;

/** Keeps only known areas and short Firebase-style codes ("permission-denied"). */
export function sanitizeClientErrors(raw: unknown): ClientError[] {
  if (!Array.isArray(raw)) return [];
  const out: ClientError[] = [];
  for (const e of raw.slice(0, MAX_ERRORS_PER_REQUEST)) {
    if (!e || !(ERROR_AREAS as readonly string[]).includes(e.area)) continue;
    const code = typeof e.code === 'string' && ERROR_CODE_RE.test(e.code) ? e.code : 'unknown';
    out.push({ area: e.area, code });
  }
  return out;
}

export function isTrackedRoute(v: unknown): v is TrackedRoute {
  return typeof v === 'string' && (TRACKED_ROUTES as readonly string[]).includes(v);
}

/**
 * Validates a request body from the browser. Returns null when it should be ignored.
 * Paths must already be route patterns; durations are clamped.
 */
export function sanitizeTrackBody(raw: unknown): { sid: string; events: TrackEvent[]; errors: ClientError[] } | null {
  let body: any = raw;
  if (typeof body === 'string') {
    if (body.length > 4000) return null;
    try {
      body = JSON.parse(body);
    } catch {
      return null;
    }
  }
  if (!body || typeof body !== 'object') return null;
  const sid = body.sid;
  if (typeof sid !== 'string' || !SID_RE.test(sid)) return null;
  const errors = sanitizeClientErrors(body.errors);
  if (!Array.isArray(body.events)) return errors.length ? { sid, events: [], errors } : null;

  const events: TrackEvent[] = [];
  for (const e of body.events.slice(0, MAX_EVENTS_PER_REQUEST)) {
    if (!e || !isTrackedRoute(e.path)) continue;
    if (e.t === 'view') {
      events.push({ t: 'view', path: e.path });
    } else if (e.t === 'time') {
      const ms = Math.round(Number(e.ms));
      if (!Number.isFinite(ms) || ms < MIN_DURATION_MS) continue;
      events.push({ t: 'time', path: e.path, ms: Math.min(ms, MAX_DURATION_MS) });
    }
  }
  return events.length || errors.length ? { sid, events, errors } : null;
}

/** Day and hour in Lagos time (UTC+1, no daylight saving), which is where students are. */
export function lagosDayHour(ms: number): { day: string; hour: number } {
  const d = new Date(ms + 60 * 60 * 1000);
  return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
}

/** Firestore map keys can't be relied on with "/" in field paths, so store routes with a safe key. */
export const routeKey = (route: TrackedRoute) => (route === '/' ? 'home' : route.slice(1).replace(/[/:]/g, '_'));
export const ROUTE_BY_KEY: Record<string, TrackedRoute> = Object.fromEntries(
  TRACKED_ROUTES.map((r) => [routeKey(r), r])
) as Record<string, TrackedRoute>;

/** The counter changes one request makes to analyticsDaily/{day}. */
export function dailyIncrements(events: TrackEvent[], newSession: boolean, hour: number) {
  let views = 0;
  let durationMs = 0;
  let durationSamples = 0;
  const byPath: Record<string, number> = {};
  for (const e of events) {
    if (e.t === 'view') {
      views += 1;
      const k = routeKey(e.path);
      byPath[k] = (byPath[k] || 0) + 1;
    } else {
      durationMs += e.ms;
      durationSamples += 1;
    }
  }
  return {
    visits: views,
    uniqueSessions: newSession ? 1 : 0,
    totalDurationMs: durationMs,
    durationSamples,
    byHour: views ? { [String(hour)]: views } : {},
    byPath,
  };
}

export interface AnalyticsDay {
  day: string;
  visits: number;
  uniqueSessions: number;
  totalDurationMs: number;
  durationSamples: number;
  byHour: Record<string, number>;
  byPath: Record<string, number>;
}

export function analyticsDayFromData(day: string, d: Record<string, any>): AnalyticsDay {
  const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const map = (m: any) =>
    m && typeof m === 'object' ? Object.fromEntries(Object.entries(m).map(([k, v]) => [k, num(v)])) : {};
  return {
    day,
    visits: num(d.visits),
    uniqueSessions: num(d.uniqueSessions),
    totalDurationMs: num(d.totalDurationMs),
    durationSamples: num(d.durationSamples),
    byHour: map(d.byHour),
    byPath: map(d.byPath),
  };
}

/** The last `count` day keys ending today (Lagos), oldest first. */
export function lastDays(count: number, nowMs = Date.now()): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) out.push(lagosDayHour(nowMs - i * 86400000).day);
  return out;
}

/** Totals and chart series for /stats from the daily documents (missing days count as zero). */
export function summarizeVisits(days: AnalyticsDay[], range: string[]) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const series = range.map((day) => {
    const d = byDay.get(day);
    return { day, visits: d?.visits || 0, sessions: d?.uniqueSessions || 0 };
  });
  const hours = Array.from({ length: 24 }, () => 0);
  const pages = new Map<TrackedRoute, number>();
  let visits = 0;
  let sessions = 0;
  let totalMs = 0;
  for (const day of range) {
    const d = byDay.get(day);
    if (!d) continue;
    visits += d.visits;
    sessions += d.uniqueSessions;
    totalMs += d.totalDurationMs;
    for (const [h, n] of Object.entries(d.byHour)) {
      const i = Number(h);
      if (i >= 0 && i < 24) hours[i] += n;
    }
    for (const [k, n] of Object.entries(d.byPath)) {
      const route = ROUTE_BY_KEY[k];
      if (route) pages.set(route, (pages.get(route) || 0) + n);
    }
  }
  return {
    visits,
    sessions,
    /** Average time a session spent on the site (all its pages together). */
    avgSessionMs: sessions ? Math.round(totalMs / sessions) : 0,
    series,
    hours,
    topPages: [...pages.entries()]
      .map(([route, views]) => ({ route, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 8),
  };
}

export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem ? `${m}m ${rem}s` : `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}
