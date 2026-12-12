import type { AwardedBadge } from '../../shared/badges';
import {
  collection,
  doc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getCountFromServer,
  type QueryDocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { cleanOldFirebaseUrl } from '../utils';
import { usersCol } from './shared';

// ─── Top Users by XP ───

export async function getTopUsersByXP(maxLimit: number = 5): Promise<any[]> {
  const q = query(
    usersCol,
    orderBy('xp', 'desc'),
    limit(maxLimit)
  );
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ uid: doc.id, ...doc.data() }));
}

// ─── Leaderboards ───

export type LeaderboardMetric = 'xp' | 'seasonXp';
/** 'global' or one of ACADEMIC_LEVELS. */
export type LeaderboardScope = string;

export interface LeaderboardEntry {
  uid: string;
  handle: string | null;
  displayName: string;
  photoURL: string | null;
  xp: number;
  seasonXp: number;
  academicLevel: string;
  badges: AwardedBadge[];
}

function leaderboardEntryFromDoc(d: QueryDocumentSnapshot<DocumentData>): LeaderboardEntry {
  const data = d.data();
  return {
    uid: d.id,
    handle: data.handle || null,
    displayName: data.displayName || 'Student',
    photoURL: cleanOldFirebaseUrl(data.photoURL) || null,
    xp: Number(data.xp) || 0,
    seasonXp: Number(data.seasonXp) || 0,
    academicLevel: data.academicLevel || '',
    badges: Array.isArray(data.badges) ? data.badges : [],
  };
}

function leaderboardBase(scope: LeaderboardScope, metric: LeaderboardMetric) {
  const filters = scope === 'global' ? [] : [where('academicLevel', '==', scope)];
  return { filters, order: orderBy(metric, 'desc') };
}

/** One page of a leaderboard. Pass the returned cursor back to load the next page. */
export async function fetchLeaderboardPage(
  scope: LeaderboardScope,
  metric: LeaderboardMetric,
  pageSize = 25,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<{ entries: LeaderboardEntry[]; cursor: QueryDocumentSnapshot<DocumentData> | null; hasMore: boolean }> {
  const { filters, order } = leaderboardBase(scope, metric);
  const snap = await getDocs(
    query(usersCol, ...filters, order, ...(cursor ? [startAfter(cursor)] : []), limit(pageSize))
  );
  const docs = snap.docs;
  return {
    entries: docs.map(leaderboardEntryFromDoc),
    cursor: docs.length ? docs[docs.length - 1] : cursor || null,
    hasMore: docs.length === pageSize,
  };
}

/** 1-based position for a score: everyone strictly ahead, plus one. */
export async function getLeaderboardRank(
  scope: LeaderboardScope,
  metric: LeaderboardMetric,
  score: number
): Promise<number> {
  const { filters } = leaderboardBase(scope, metric);
  const snap = await getCountFromServer(query(usersCol, ...filters, where(metric, '>', score)));
  return snap.data().count + 1;
}

/** Who holds the Pioneer badge for each level (levelKey -> uid). */
export async function getPioneers(): Promise<Record<string, string>> {
  try {
    const snap = await getDocs(collection(db, 'pioneers'));
    const out: Record<string, string> = {};
    snap.docs.forEach((d) => (out[d.id] = d.data().uid));
    return out;
  } catch {
    return {};
  }
}
