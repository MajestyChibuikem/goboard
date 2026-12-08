import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { db } from './firebase';
import { computePlatformStats, type PlatformStats } from '../shared/platformStats';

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

  const recompute = () => callback(computePlatformStats(users, projects, 0));

  const unsubUsers = onSnapshot(
    query(collection(db, 'users'), limit(2000)),
    (snap) => {
      users = snap.docs.map((d) => d.data());
      recompute();
    },
    (err) => console.warn('[telemetry] users onSnapshot error:', err)
  );

  const unsubProjects = onSnapshot(
    collection(db, 'projects'),
    (snap) => {
      projects = {
        total: snap.size,
        approved: snap.docs.filter((d) => d.data().approvalStatus === 'approved').length,
      };
      recompute();
    },
    (err) => console.warn('[telemetry] projects onSnapshot error:', err)
  );

  return () => {
    unsubUsers();
    unsubProjects();
  };
}
