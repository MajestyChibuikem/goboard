import {
  collection,
  doc,
  getDoc,
  onSnapshot,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { errorCode } from '../dataErrors';
import { Project, UserPrivateDetails } from '../../types';
import { cleanOldFirebaseUrl } from '../utils';
import { projectFromStoredFields } from '../projectMapper';
export { sanitizeFirestoreData, projectFromData } from './plain';

// ─── Collection refs ───

export const projectsCol = collection(db, 'projects');
export const usersCol = collection(db, 'users');
export const votesCol = collection(db, 'votes');
export const examPapersCol = collection(db, 'examPapers');
export const courseBountiesCol = collection(db, 'courseBounties');
export const payoutsCol = collection(db, 'payouts');
export const campaignSubmissionsCol = collection(db, 'campaignSubmissions');
export const campaignsCol = collection(db, 'campaigns');
export const campaignPlayersCol = collection(db, 'campaignPlayers');
export const campaignQualifiersCol = collection(db, 'campaignQualifiers');
export const campaignScoresCol = collection(db, 'campaignScores');
export const campaignTeamsCol = collection(db, 'campaignTeams');

// ─── Private user details (users/{uid}/private/details) ───
// Email, bank details and student ID links live here, readable only by the owner and admins.

export function userPrivateDetailsRef(uid: string) {
  return doc(db, 'users', uid, 'private', 'details');
}

export async function getUserPrivateDetails(uid: string): Promise<UserPrivateDetails> {
  try {
    const snap = await getDoc(userPrivateDetailsRef(uid));
    return snap.exists() ? (snap.data() as UserPrivateDetails) : {};
  } catch (err) {
    console.warn('getUserPrivateDetails failed:', err);
    return {};
  }
}

export function subscribeToUserPrivateDetails(
  uid: string,
  callback: (details: UserPrivateDetails) => void
) {
  return onSnapshot(
    userPrivateDetailsRef(uid),
    (snap) => callback(snap.exists() ? (snap.data() as UserPrivateDetails) : {}),
    (err) => {
      console.warn('subscribeToUserPrivateDetails error:', err);
      callback({});
    }
  );
}

export const withCleanIdCard = <T extends { studentIdCardUrl?: string | null }>(users: T[]) =>
  users.map((u) => ({ ...u, studentIdCardUrl: cleanOldFirebaseUrl(u.studentIdCardUrl ?? null) }));

export const campaignConfigDoc = doc(db, 'settings', 'campaignConfig');

export function tsToISO(ts: any): string {
  if (!ts) return new Date().toISOString();
  if (ts.toDate) return ts.toDate().toISOString();
  return new Date(ts).toISOString();
}

export function projectFromDoc(docSnap: any): Project {
  return projectFromStoredFields(docSnap.id, docSnap.data());
}

/** Not allowed to read it (e.g. pending review) counts as "not found"; other failures throw. */
export const isPermissionDenied = (err: unknown) => errorCode(err) === 'permission-denied';
