import {
  doc,
  getDoc,
  getDocs,
  query,
  where,
  onSnapshot,
  increment,
  serverTimestamp,
  writeBatch,
  documentId,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { reportDataError } from '../dataErrors';
import { reportXpEvent } from '../xpClient';
import { cleanOldFirebaseUrl } from '../utils';
import { usersCol, votesCol } from './shared';

// ─── Voting ───

export async function toggleVote(
  projectId: string,
  userId: string,
  authorUid?: string
): Promise<boolean> {
  const voteId = `${userId}_${projectId}`;
  const voteRef = doc(db, 'votes', voteId);
  const projectRef = doc(db, 'projects', projectId);

  const voteSnap = await getDoc(voteRef);

  const batch = writeBatch(db);

  if (voteSnap.exists()) {
    // Already voted — remove vote
    batch.delete(voteRef);
    batch.update(projectRef, { likes: increment(-1) });
    await batch.commit();
    return false;
  } else {
    // New vote
    batch.set(voteRef, {
      userId,
      projectId,
      createdAt: serverTimestamp(),
    });
    batch.update(projectRef, { likes: increment(1) });
    await batch.commit();

    // Report vote cast to server-authoritative XP engine (async, non-blocking)
    if (authorUid && authorUid !== userId) {
      reportXpEvent({ type: 'VOTE_CAST', projectId }).catch(console.warn);
    }

    return true;
  }
}

export async function getUserVotes(userId: string): Promise<Set<string>> {
  const q = query(votesCol, where('userId', '==', userId));
  const snap = await getDocs(q);
  const votedProjectIds = new Set<string>();
  snap.forEach(doc => votedProjectIds.add(doc.data().projectId));
  return votedProjectIds;
}

export function subscribeToUserVotes(userId: string, callback: (votes: Set<string>) => void) {
  const q = query(votesCol, where('userId', '==', userId));
  return onSnapshot(q, (snapshot) => {
    const voted = new Set<string>();
    snapshot.forEach(docSnap => {
      const d = docSnap.data();
      if (d?.projectId) voted.add(d.projectId);
    });
    callback(voted);
  }, (err) => reportDataError('votes', err));
}

export interface ProjectVoterInfo {
  userId: string;
  displayName: string;
  photoURL?: string | null;
  department?: string;
  rank?: string;
  votedAt?: string;
}

export async function getProjectVoters(projectId: string): Promise<ProjectVoterInfo[]> {
  try {
    const q = query(votesCol, where('projectId', '==', projectId));
    const snap = await getDocs(q);
    if (snap.empty) return [];

    const voterList: { userId: string; votedAt?: string }[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (data.userId) {
        let votedAt: string | undefined;
        if (data.createdAt && typeof data.createdAt.toDate === 'function') {
          votedAt = data.createdAt.toDate().toISOString();
        } else if (typeof data.createdAt === 'string') {
          votedAt = data.createdAt;
        }
        voterList.push({ userId: data.userId, votedAt });
      }
    });

    // Sort newest voters first
    voterList.sort((a, b) => {
      const timeA = a.votedAt ? new Date(a.votedAt).getTime() : 0;
      const timeB = b.votedAt ? new Date(b.votedAt).getTime() : 0;
      return timeB - timeA;
    });

    const topVoters = voterList.slice(0, 50);
    const userIds = Array.from(new Set(topVoters.map((v) => v.userId)));
    const profileMap = new Map<string, any>();

    // Chunk into batches of 30 for Firestore `in` query to minimize round-trips
    const CHUNK_SIZE = 30;
    for (let i = 0; i < userIds.length; i += CHUNK_SIZE) {
      const chunk = userIds.slice(i, i + CHUNK_SIZE);
      if (chunk.length === 0) continue;
      try {
        const userQuery = query(usersCol, where(documentId(), 'in', chunk));
        const userDocs = await getDocs(userQuery);
        userDocs.forEach((docSnap) => {
          if (docSnap.exists()) {
            const uData = docSnap.data();
            if (uData.photoURL) {
              uData.photoURL = cleanOldFirebaseUrl(uData.photoURL);
            }
            profileMap.set(docSnap.id, uData);
          }
        });
      } catch (err) {
        console.warn('Batch fetch user profiles failed:', err);
      }
    }

    return topVoters.map(({ userId, votedAt }) => {
      const profile = profileMap.get(userId);
      return {
        userId,
        displayName: profile?.displayName || 'Student Builder',
        photoURL: profile?.photoURL || null,
        department: profile?.department || undefined,
        rank: profile?.rank || 'Freshman Coder',
        votedAt,
      };
    });
  } catch (err) {
    console.warn('getProjectVoters failed:', err);
    return [];
  }
}
