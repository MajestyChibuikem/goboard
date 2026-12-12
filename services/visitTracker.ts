import {
  normalizeTrackedPath,
  MAX_EVENTS_PER_SESSION,
  MAX_DURATION_MS,
  MIN_DURATION_MS,
  type TrackedRoute,
  type TrackEvent,
  type ClientError,
} from '../shared/telemetry';

// Counts page views and time on page for /stats, using GoBoard's own /api/track.
// Each browser tab gets a random id kept in sessionStorage; it is never linked to the
// signed-in account. Visitors with "Do Not Track" or "Global Privacy Control" turned on
// are not counted at all.

const SID_KEY = 'gb_visit_sid';

function trackingAllowed(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const dnt = nav.doNotTrack ?? (window as any).doNotTrack ?? nav.msDoNotTrack;
  if (dnt === '1' || dnt === 'yes') return false;
  if (nav.globalPrivacyControl === true) return false;
  return true;
}

function sessionId(): string | null {
  try {
    const existing = sessionStorage.getItem(SID_KEY);
    if (existing && /^[a-z0-9]{16,40}$/.test(existing)) return existing;
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const sid = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    sessionStorage.setItem(SID_KEY, sid);
    return sid;
  } catch {
    return null;
  }
}

let started = false;
let sid: string | null = null;
let sent = 0;
let currentRoute: TrackedRoute | null = null;
let visibleSince: number | null = null;
let accumulatedMs = 0;

function send(events: TrackEvent[]) {
  if (!sid || events.length === 0 || sent >= MAX_EVENTS_PER_SESSION) return;
  const batch = events.slice(0, MAX_EVENTS_PER_SESSION - sent);
  sent += batch.length;
  post(JSON.stringify({ sid, events: batch }));
}

function post(body: string) {
  try {
    // text/plain keeps sendBeacon a "simple" request (no CORS preflight).
    if (navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'text/plain' }))) return;
  } catch {
    // fall back to fetch
  }
  fetch('/api/track', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(
    () => {}
  );
}

const reportedErrors = new Set<string>();

/**
 * Tells /api/track that a load or save failed, so it shows in the Vercel logs.
 * Each area and code is sent once per page load; nothing is sent when the visitor
 * has Do Not Track or Global Privacy Control on.
 */
export function reportClientError(error: ClientError) {
  const key = `${error.area}:${error.code}`;
  if (reportedErrors.has(key) || reportedErrors.size >= 20 || !trackingAllowed()) return;
  reportedErrors.add(key);
  const id = sid || sessionId();
  if (!id) return;
  post(JSON.stringify({ sid: id, events: [], errors: [error] }));
}

/** Moves visible time on the current page into accumulatedMs. */
function pauseClock() {
  if (visibleSince !== null) {
    accumulatedMs += Date.now() - visibleSince;
    visibleSince = null;
  }
}

function timeEventForCurrent(): TrackEvent | null {
  pauseClock();
  const ms = Math.min(accumulatedMs, MAX_DURATION_MS);
  accumulatedMs = 0;
  if (!currentRoute || ms < MIN_DURATION_MS) return null;
  return { t: 'time', path: currentRoute, ms };
}

function onRoute(pathname: string) {
  const route = normalizeTrackedPath(pathname);
  if (route === currentRoute) return; // query-string or same-pattern changes
  const events: TrackEvent[] = [];
  const time = timeEventForCurrent();
  if (time) events.push(time);
  currentRoute = route;
  if (route) {
    events.push({ t: 'view', path: route });
    if (document.visibilityState === 'visible') visibleSince = Date.now();
  }
  send(events);
}

/**
 * Starts counting. `subscribe` must call back with every new pathname (the router's
 * subscribe works). Safe to call more than once.
 */
export function startVisitTracker(initialPath: string, subscribe: (onPath: (path: string) => void) => void) {
  if (started) return;
  started = true;
  if (import.meta.env.DEV && import.meta.env.VITE_TRACK_IN_DEV !== 'true') return;
  if (!trackingAllowed()) return;
  sid = sessionId();
  if (!sid) return;

  onRoute(initialPath);
  subscribe(onRoute);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      const time = timeEventForCurrent();
      if (time) send([time]);
    } else if (currentRoute) {
      visibleSince = Date.now();
    }
  });
  // pagehide covers closing the tab on browsers that skip visibilitychange.
  window.addEventListener('pagehide', () => {
    const time = timeEventForCurrent();
    if (time) send([time]);
  });
}
