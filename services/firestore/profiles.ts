import {
  collection,
  doc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  setDoc,
  type DocumentReference,
} from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { Project } from '../../types';
import { cleanOldFirebaseUrl } from '../utils';
import {
  projectFromDoc,
  projectsCol,
  userPrivateDetailsRef,
  votesCol,
} from './shared';
import { uploadToCloudinary } from './uploads';

// ─── User Profile Management ───

export async function updateDisplayName(userId: string, newName: string) {
  const userRef = doc(db, 'users', userId);
  const snap = await getDoc(userRef);
  if (!snap.exists()) throw new Error('User not found');

  const data = snap.data();
  if (data.hasEditedDisplayName === true) {
    throw new Error('You can only edit your display name once');
  }

  // Update Firestore user doc
  await updateDoc(userRef, {
    displayName: newName.trim(),
    hasEditedDisplayName: true,
    displayNameEditedAt: new Date().toISOString(),
  });

  // Update Firebase Auth user profile
  const currentUser = auth.currentUser;
  if (currentUser) {
    await updateProfile(currentUser, { displayName: newName.trim() });
  }
}

export async function canPostUpdate(projectId: string, userId: string): Promise<boolean> {
  const projectRef = doc(db, 'projects', projectId);
  const projectSnap = await getDoc(projectRef);
  if (!projectSnap.exists()) return false;

  const projectData = projectSnap.data();
  if (projectData.authorUid === userId) return true;

  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);
  if (!userSnap.exists()) return false;

  return userSnap.data().isAdmin === true;
}

export async function deleteProject(projectId: string, userId: string) {
  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);
  if (!userSnap.exists() || !userSnap.data().isAdmin) {
    throw new Error('Only admins can delete projects');
  }

  // Delete project document
  await deleteDoc(doc(db, 'projects', projectId));

  // Delete all votes for this project
  const votesQuery = query(votesCol, where('projectId', '==', projectId));
  const votesSnap = await getDocs(votesQuery);
  const batch = writeBatch(db);
  votesSnap.docs.forEach(doc => batch.delete(doc.ref));
  await batch.commit();
}

/** Firestore batches cap at 500 operations; commit each chunk and await it. */
async function deleteInBatches(refs: DocumentReference[]): Promise<number> {
  let deleted = 0;
  for (let i = 0; i < refs.length; i += 500) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(i, i + 500)) {
      batch.delete(ref);
    }
    await batch.commit();
    deleted += Math.min(500, refs.length - i);
  }
  return deleted;
}

export async function resetDatabase() {
  console.warn('⚠️  RESETTING DATABASE: Deleting all projects and votes...');

  // Collect everything first so partial failure surfaces before the first delete.
  const [projectsSnap, votesSnap] = await Promise.all([
    getDocs(projectsCol),
    getDocs(votesCol),
  ]);

  const deletedProjects = await deleteInBatches(projectsSnap.docs.map((d) => d.ref));
  const deletedVotes = await deleteInBatches(votesSnap.docs.map((d) => d.ref));

  console.log(`✓ Database reset complete. Deleted ${deletedProjects} projects and ${deletedVotes} votes. Users collection preserved.`);
}

// ─── User Profile ───

export async function uploadUserAvatar(
  _userId: string,
  file: File
): Promise<string> {
  return uploadToCloudinary(file);
}

export async function uploadStudentIdCard(
  userId: string,
  file: File
): Promise<string> {
  const imageUrl = await uploadToCloudinary(file);
  await setDoc(
    userPrivateDetailsRef(userId),
    { studentIdCardUrl: imageUrl, verificationRejectionReason: null },
    { merge: true }
  );
  await updateDoc(doc(db, 'users', userId), {
    verificationStatus: 'pending',
  });
  return imageUrl;
}

export async function uploadUserBanner(
  userId: string,
  file: File
): Promise<string> {
  const imageUrl = await uploadToCloudinary(file);
  await updateDoc(doc(db, 'users', userId), {
    bannerUrl: imageUrl,
  });
  return imageUrl;
}

export async function getUserProfile(userId: string) {
  const snap = await getDoc(doc(db, 'users', userId));
  if (!snap.exists()) return null;
  const data = snap.data();
  if (data.photoURL) {
    data.photoURL = cleanOldFirebaseUrl(data.photoURL);
  }
  return { uid: userId, ...data };
}

export async function getUserProjects(authorUid: string): Promise<Project[]> {
  const q = query(projectsCol, where('authorUid', '==', authorUid));
  const snap = await getDocs(q);
  return snap.docs.map(projectFromDoc);
}

export async function getUserApprovedProjects(authorUid: string): Promise<Project[]> {
  try {
    const q = query(
      projectsCol,
      where('authorUid', '==', authorUid),
      where('approvalStatus', '==', 'approved')
    );
    const snap = await getDocs(q);
    return snap.docs
      .map(projectFromDoc)
      .filter(p => !p.isSuspended);
  } catch (err) {
    console.warn('getUserApprovedProjects failed or access denied:', err);
    return [];
  }
}

// ─── Public profile handles ───

/** True when nobody owns `handle` yet (or the current user owns it). */
export async function isHandleAvailable(handle: string, myUid?: string): Promise<boolean> {
  const snap = await getDoc(doc(db, 'handles', handle));
  return !snap.exists() || (!!myUid && snap.data()?.uid === myUid);
}

/** Claims a handle for the signed-in user via the server (it enforces uniqueness). */
export async function claimHandle(handle: string): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Sign in to choose a handle.');
  const token = await currentUser.getIdToken();
  const res = await fetch('/api/claim-handle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ handle }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error || 'Could not save your handle.');
  // A 200 without a handle (e.g. an HTML page from a proxy) means nothing was saved.
  if (typeof body?.handle !== 'string' || !body.handle) throw new Error('Could not save your handle. Please try again.');
  return body.handle;
}

/**
 * Turns the `:handle` in /u/:handle into a uid. Accepts a handle or, for people who
 * haven't picked one yet, a raw uid.
 */
export async function resolveProfileUid(handleOrUid: string): Promise<string | null> {
  const key = handleOrUid.trim();
  if (!key) return null;
  const handleSnap = await getDoc(doc(db, 'handles', key.toLowerCase()));
  if (handleSnap.exists()) return handleSnap.data()?.uid || null;
  const userSnap = await getDoc(doc(db, 'users', key));
  return userSnap.exists() ? key : null;
}
