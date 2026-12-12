import {
  collection,
  doc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
  setDoc,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { reportDataError } from '../dataErrors';
import { Project } from '../../types';
import { projectsCol } from './shared';

// ─── Seed Data ───

// ─── Favorites ───

export async function toggleFavorite(userId: string, projectId: string): Promise<boolean> {
  const favRef = doc(db, 'users', userId, 'favorites', projectId);
  const snap = await getDoc(favRef);
  if (snap.exists()) {
    await deleteDoc(favRef);
    return false; // removed
  } else {
    // projectId makes the favourite findable as a watcher of the project
    await setDoc(favRef, { addedAt: serverTimestamp(), projectId });
    return true; // added
  }
}

export async function getUserFavorites(userId: string): Promise<Set<string>> {
  const favsCol = collection(db, 'users', userId, 'favorites');
  const snap = await getDocs(favsCol);
  return new Set(snap.docs.map(d => d.id));
}

export function subscribeToUserFavorites(userId: string, callback: (favs: Set<string>) => void) {
  const favsCol = collection(db, 'users', userId, 'favorites');
  return onSnapshot(favsCol, (snap) => {
    callback(new Set(snap.docs.map(d => d.id)));
    // Favourites saved before watching existed have no projectId, so their project
    // couldn't find them. Add it (owners may write their own favourites).
    snap.docs.forEach(d => {
      if (!d.metadata.hasPendingWrites && d.data().projectId !== d.id) {
        updateDoc(d.ref, { projectId: d.id }).catch(() => {});
      }
    });
  }, (err) => reportDataError('favorites', err));
}

export async function seedProjects(projects: Project[]) {
  const snap = await getDocs(query(projectsCol));
  if (!snap.empty) return; // Already seeded

  const batch = writeBatch(db);
  projects.forEach(p => {
    const ref = doc(projectsCol);
    batch.set(ref, {
      title: p.title,
      description: p.description,
      studentName: p.studentName,
      level: p.level,
      category: p.category,
      techStack: p.techStack,
      imageUrl: p.imageUrl,
      screenshots: p.screenshots,
      likes: p.likes,
      demoUrl: p.demoUrl || null,
      repoUrl: p.repoUrl || null,
      datePosted: Timestamp.fromDate(new Date(p.datePosted)),
      comments: p.comments,
      status: p.status,
      updates: p.updates,
      authorUid: null, // seed data has no real author
      approvalStatus: 'approved', // seed data is pre-approved
    });
  });
  await batch.commit();
}
