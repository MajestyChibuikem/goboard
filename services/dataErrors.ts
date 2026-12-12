import type { ErrorArea } from '../shared/telemetry';
import { reportClientError } from './visitTracker';

// Turns Firebase failures into something people can act on, and reports them, so
// a failed load shows a message and a Retry button instead of an empty page.

/** Firebase's error code without its prefix ("firestore/unavailable" -> "unavailable"). */
export function errorCode(err: unknown): string {
  const raw = (err as any)?.code;
  if (typeof raw !== 'string' || !raw) return 'unknown';
  return raw.replace(/^[a-z]+\//, '').toLowerCase();
}

/** True when the browser says it has no connection. */
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** A short, plain explanation of why something didn't load. */
export function friendlyLoadError(err: unknown): string {
  const code = errorCode(err);
  if (isOffline() || code === 'unavailable') return "You seem to be offline. Check your connection and try again.";
  if (code === 'resource-exhausted') return 'GoBoard is very busy right now and has hit its daily limit. Please try again later.';
  if (code === 'permission-denied' || code === 'unauthenticated') return "You don't have access to this. Try signing in again.";
  if (code === 'deadline-exceeded') return 'This is taking too long to load. Please try again.';
  return 'Something went wrong loading this. Please try again.';
}

/** A short, plain explanation of why something wasn't saved ("your comment"). */
export function friendlySaveError(err: unknown, what = 'your change'): string {
  const code = errorCode(err);
  if (isOffline() || code === 'unavailable') return `You seem to be offline, so ${what} wasn't saved.`;
  if (code === 'resource-exhausted') return `GoBoard has hit its daily limit, so ${what} wasn't saved. Please try again later.`;
  if (code === 'permission-denied' || code === 'unauthenticated') return "You don't have permission to do that. Try signing in again.";
  if (code === 'not-found') return `This was removed, so ${what} wasn't saved.`;
  return `${what.charAt(0).toUpperCase()}${what.slice(1)} wasn't saved. Please try again.`;
}

/** Logs a failed load or save and reports it (see /api/track, "[client-error]"). */
export function reportDataError(area: ErrorArea, err: unknown) {
  console.warn(`[${area}]`, err);
  reportClientError({ area, code: errorCode(err) });
}
