import { loadDb } from './dataLoader';
import { computePlatformStats, type PlatformStats } from '../shared/platformStats';
import { analyticsDayFromData, lastDays, summarizeVisits } from '../shared/telemetry';

export type { PlatformStats };

/** Public aggregate stats, computed server-side (works for signed-out visitors). */
export async function getPlatformStats(): Promise<PlatformStats> {
  const res = await fetch('/api/stats');
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error || `Stats request failed (${res.status})`);
  }
  return res.json();
}

/**
 * Live stats for the admin dashboard. Admins can read every user and project, so this
 * runs on the client and updates as documents change.
 */
export function subscribeToPlatformStatsLive(
  callback: (stats: PlatformStats) => void
): () => void {
  let users: Record<string, unknown>[] = [];
  let projects = { total: 0, approved: 0 };
  // Each project keeps its own upvote count, so total them from the snapshot we already
  // have instead of reading every vote document.
  let totalVotes = 0;

  const recompute = () => callback(computePlatformStats(users, projects, totalVotes));

  // The listeners start once the database library has loaded (see dataLoader.ts).
  let stopped = false;
  let unsubUsers = () => {};
  let unsubProjects = () => {};
  loadDb().then(
    ({ db, onSnapshot, query, collection, limit }) => {
      if (stopped) return;
      unsubUsers = onSnapshot(
        query(collection(db, 'users'), limit(2000)),
        (snap) => {
          users = snap.docs.map((d) => d.data());
          recompute();
        },
        (err) => console.warn('[telemetry] users onSnapshot error:', err)
      );

      unsubProjects = onSnapshot(
        collection(db, 'projects'),
        (snap) => {
          projects = {
            total: snap.size,
            approved: snap.docs.filter((d) => d.data().approvalStatus === 'approved').length,
          };
          totalVotes = snap.docs.reduce((sum, d) => {
            const likes = d.data().likes;
            return sum + (typeof likes === 'number' && likes > 0 ? likes : 0);
          }, 0);
          recompute();
        },
        (err) => console.warn('[telemetry] projects onSnapshot error:', err)
      );
    },
    (err) => console.warn('[telemetry] could not load the database code:', err)
  );

  return () => {
    stopped = true;
    unsubUsers();
    unsubProjects();
  };
}

export type VisitSummary = ReturnType<typeof summarizeVisits>;

/** Visit counters for the last `days` days (Lagos time), from GoBoard's own tracker. */
export async function getVisitSummary(days = 30): Promise<VisitSummary> {
  const range = lastDays(days);
  const { db, collection, documentId, getDocs, limit, query, where } = await loadDb();
  const snap = await getDocs(
    query(collection(db, 'analyticsDaily'), where(documentId(), '>=', range[0]), limit(days + 1))
  );
  return summarizeVisits(
    snap.docs.map((d) => analyticsDayFromData(d.id, d.data())),
    range
  );
}
