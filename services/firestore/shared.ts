import {
  collection,
  doc,
  getDoc,
  onSnapshot,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { errorCode } from '../dataErrors';
import { Project, UserPrivateDetails } from '../../types';
import { cleanOldFirebaseUrl } from '../utils';
import { projectFromStoredFields } from '../projectMapper';

// ─── Collection refs ───

export const projectsCol = collection(db, 'projects');
export const usersCol = collection(db, 'users');
export const votesCol = collection(db, 'votes');
export const examPapersCol = collection(db, 'examPapers');
export const courseBountiesCol = collection(db, 'courseBounties');
export const payoutsCol = collection(db, 'payouts');
export const campaignSubmissionsCol = collection(db, 'campaignSubmissions');
export const campaignsCol = collection(db, 'campaigns');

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

// ─── Helpers ───

/**
 * Recursively strips undefined fields from nested objects and arrays so Firestore
 * never throws "Unsupported field value: undefined". Preserves Dates, Timestamps, and FieldValues.
 */
export function sanitizeFirestoreData<T>(val: T): T {
  if (val === null || val === undefined) {
    return val;
  }
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined)
      .map((item) => sanitizeFirestoreData(item)) as unknown as T;
  }
  if (typeof val === 'object') {
    const proto = Object.getPrototypeOf(val);
    if (proto === Object.prototype || proto === null) {
      const res: Record<string, any> = {};
      for (const [k, v] of Object.entries(val)) {
        if (v !== undefined) {
          res[k] = sanitizeFirestoreData(v);
        }
      }
      return res as T;
    }
  }
  return val;
}

export function tsToISO(ts: any): string {
  if (!ts) return new Date().toISOString();
  if (ts.toDate) return ts.toDate().toISOString();
  return new Date(ts).toISOString();
}

/** A project from its raw stored fields (e.g. the copy api/render.ts sends with the page). */
export function projectFromData(id: string, data: any): Project {
  return projectFromStoredFields(id, data);
}

export function projectFromDoc(docSnap: any): Project {
  return projectFromStoredFields(docSnap.id, docSnap.data());
}

/** Not allowed to read it (e.g. pending review) counts as "not found"; other failures throw. */
export const isPermissionDenied = (err: unknown) => errorCode(err) === 'permission-denied';
