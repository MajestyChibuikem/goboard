import {
  collection,
  doc,
  addDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  writeBatch,
  setDoc,
  limit,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { reportDataError } from '../dataErrors';
import {
  Project,
  Comment,
  Notification,
  BoardNotice,
} from '../../types';
import { keepMentionsInText, nameSearchPrefixes } from '../../utils/mentions';
import { sanitizeFirestoreData } from './shared';
import { parseMentions } from './plain';
export { parseMentions } from './plain';

// ─── Notification System ───

export async function createNotification(notification: Omit<Notification, 'id' | 'createdAt' | 'expiresAt'>) {
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(); // 2 days from now

  const cleanNotification = sanitizeFirestoreData(notification);

  const userNotifRef = collection(db, 'users', notification.userId, 'notifications');
  await addDoc(userNotifRef, {
    ...cleanNotification,
    createdAt: now,
    expiresAt,
  });
}

/**
 * "Request to collaborate": tells a project's author that the signed-in student wants to
 * help, with a link to their public profile. One request per student per project: the
 * notification id is fixed, and the rules don't let the sender overwrite it.
 */
export async function requestCollaboration(params: {
  project: Pick<Project, 'id' | 'title' | 'authorUid'>;
  requester: { uid: string; displayName: string; handle?: string | null };
  note?: string;
}): Promise<void> {
  const { project, requester } = params;
  if (!project.authorUid || project.authorUid === requester.uid) {
    throw new Error("You can't request to join your own project.");
  }
  const note = (params.note || '').trim().slice(0, 280);
  const who = requester.handle ? `@${requester.handle}` : requester.displayName;
  const now = new Date().toISOString();
  const ref = doc(db, 'users', project.authorUid, 'notifications', `collab_${project.id}_${requester.uid}`);
  try {
    await setDoc(ref, {
      type: 'collab_request',
      userId: project.authorUid,
      triggerUid: requester.uid,
      triggerDisplayName: requester.displayName,
      projectId: project.id,
      projectTitle: project.title,
      message: `${who} would like to collaborate on ${project.title}.`,
      previewText: note || 'Open their profile to see their projects and GitHub.',
      viewedAt: null,
      link: { type: 'user', id: requester.handle || requester.uid },
      createdAt: now,
      // Kept for a week so the author has time to see it.
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      throw new Error("You've already sent a request for this project. The author will see it in their notifications.");
    }
    throw err;
  }
}

export async function markNotificationAsViewed(userId: string, notificationId: string) {
  const notifRef = doc(db, 'users', userId, 'notifications', notificationId);
  await updateDoc(notifRef, {
    viewedAt: new Date().toISOString(),
  });
}

/**
 * Deletes the user's notifications whose expiresAt has passed (runs at sign-in).
 * Notifications that were viewed but haven't expired are kept.
 */
export async function deleteExpiredNotifications(userId: string) {
  const userNotifRef = collection(db, 'users', userId, 'notifications');
  const q = query(userNotifRef, where('expiresAt', '<', new Date().toISOString()));
  const snap = await getDocs(q);

  // A batch holds at most 500 writes
  for (let i = 0; i < snap.docs.length; i += 500) {
    const batch = writeBatch(db);
    for (const d of snap.docs.slice(i, i + 500)) batch.delete(d.ref);
    await batch.commit();
  }
}

export function subscribeToUserNotifications(
  userId: string,
  /**
   * `fromCache` is true when Firestore answered from its cache. Once it decides it's
   * offline it reports an empty cached list, so empty + fromCache means "offline",
   * not "no notifications".
   */
  callback: (notifications: Notification[], info: { fromCache: boolean }) => void,
  /** Called when notifications can't be loaded at all (the listener has stopped). */
  onError?: (err: unknown) => void
) {
  const userNotifRef = collection(db, 'users', userId, 'notifications');
  const q = query(userNotifRef, orderBy('createdAt', 'desc'));

  return onSnapshot(q, (snapshot) => {
    const notifications = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as Notification[];
    callback(notifications, { fromCache: snapshot.metadata.fromCache });
  }, (err) => {
    reportDataError('notifications', err);
    onError?.(err);
  });
}

/** Keeps only tags still in the text; drops the field when there are none (Firestore rejects undefined). */
/**
 * Firestore rejects `undefined` anywhere in a document, so parent references must be
 * explicit: null for the link fields we always write, absent for the optional commit
 * ref. Shared by project and writing comments so the two paths can't drift.
 */
export function normalizeCommentParentRefs(comment: Comment) {
  if (!comment.parentUpdateId) comment.parentUpdateId = null;
  if (!comment.parentCommentId) comment.parentCommentId = null;
  // Only keep the commit reference when there is one
  if (!comment.parentCommit) delete comment.parentCommit;
}

export function normalizeCommentMentions(comment: Comment) {
  const kept = keepMentionsInText(comment.content || '', comment.mentions || []);
  if (kept.length) comment.mentions = kept;
  else delete comment.mentions;
}

/**
 * Notifies people tagged in a comment. Tags picked from the suggestion list carry a uid;
 * an "@Name" typed by hand still falls back to a display-name lookup, as before.
 * Skips the comment's author and anyone in `notified` (e.g. already told about a reply).
 */
export async function notifyCommentMentions(
  comment: Comment,
  notified: Set<string>,
  target: { projectId: string; projectTitle: string; link: NonNullable<Notification['link']> }
) {
  const uids: string[] = (comment.mentions || []).map(m => m.uid);
  const taggedNames = (comment.mentions || []).map(m => m.name);
  for (const name of parseMentions(comment.content)) {
    if (taggedNames.some(t => t.startsWith(name) || name.startsWith(t))) continue;
    const found = await findUserByDisplayName(name);
    if (found?.uid) uids.push(found.uid);
  }
  for (const uid of uids) {
    if (!uid || uid === comment.authorUid || notified.has(uid)) continue;
    notified.add(uid);
    await createNotification({
      type: 'mention',
      userId: uid,
      triggerUid: comment.authorUid || 'unknown',
      triggerDisplayName: comment.author,
      projectId: target.projectId,
      projectTitle: target.projectTitle,
      commentId: comment.id,
      message: `${comment.author} mentioned you in a comment`,
      previewText: comment.content.substring(0, 100),
      viewedAt: null,
      link: target.link,
    });
  }
}

/** People whose display name starts with `query`, for the @ suggestion list. */
export async function searchUsersByName(
  query_: string,
  max = 6
): Promise<{ uid: string; displayName: string; photoURL: string | null; handle?: string | null }[]> {
  const usersRef = collection(db, 'users');
  const found = new Map<string, { uid: string; displayName: string; photoURL: string | null; handle?: string | null }>();
  await Promise.all(
    nameSearchPrefixes(query_).map(async prefix => {
      const q = query(usersRef, where('displayName', '>=', prefix), where('displayName', '<', prefix + '\uf8ff'), limit(max));
      const snap = await getDocs(q);
      snap.docs.forEach(d => {
        const data = d.data();
        if (data.displayName && !found.has(d.id)) {
          found.set(d.id, { uid: d.id, displayName: data.displayName, photoURL: data.photoURL || null, handle: data.handle || null });
        }
      });
    })
  );
  return [...found.values()].sort((a, b) => a.displayName.localeCompare(b.displayName)).slice(0, max);
}

export async function findUserByDisplayName(displayName: string): Promise<{ uid: string; [key: string]: any } | null> {
  const trimmed = displayName.trim();
  if (!trimmed) return null;
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('displayName', '==', trimmed), limit(1));
  const snap = await getDocs(q);

  if (snap.empty) {
    // If multiple words were passed, try matching just the first word as a fallback
    const words = trimmed.split(/\s+/);
    if (words.length > 1) {
      const qFirst = query(usersRef, where('displayName', '==', words[0]), limit(1));
      const snapFirst = await getDocs(qFirst);
      if (!snapFirst.empty) {
        const d = snapFirst.docs[0];
        return { uid: d.id, ...d.data() };
      }
    }
    return null;
  }
  const d = snap.docs[0];
  return { uid: d.id, ...d.data() };
}

// ─── Board Notice ───

export async function getBoardNotice(): Promise<BoardNotice | null> {
  const docRef = doc(db, 'settings', 'boardNotice');
  const snap = await getDoc(docRef);
  if (!snap.exists()) {
    // First time: create default
    const defaultNotice: BoardNotice = {
      id: 'boardNotice',
      title: 'Board Notice',
      content: 'Post more projects to gain more XP!!',
      updatedAt: new Date().toISOString(),
    };
    await setDoc(docRef, defaultNotice);
    return defaultNotice;
  }
  return snap.data() as BoardNotice;
}

export async function updateBoardNotice(content: string, adminUid: string): Promise<void> {
  const docRef = doc(db, 'settings', 'boardNotice');
  await setDoc(docRef, {
    title: 'Board Notice',
    content,
    updatedAt: new Date().toISOString(),
    updatedBy: adminUid,
  }, { merge: true });
}
