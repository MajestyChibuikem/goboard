// Storage for a project's "At a glance" summary (issue #98, part 3).
//
// projectGlance/{projectId} holds one summary per project, for the version in
// `contentHash` (the same hash as the moderation report and the student's feedback,
// so an edit gets a new summary). Only the server writes it.

import { toProjectGlance, type ProjectGlance } from '../../shared/projectGlance.js';

const COLLECTION = 'projectGlance';

export async function readSavedGlance(db: FirebaseFirestore.Firestore, projectId: string): Promise<ProjectGlance | null> {
  try {
    const snap = await db.collection(COLLECTION).doc(projectId).get();
    return snap.exists ? toProjectGlance(snap.data()) : null;
  } catch (err) {
    console.warn('[glance] could not read the saved summary:', err);
    return null;
  }
}

/** Returns false if the save failed; the caller still has the summary to send back. */
export async function saveGlance(db: FirebaseFirestore.Firestore, projectId: string, glance: ProjectGlance): Promise<boolean> {
  try {
    await db.collection(COLLECTION).doc(projectId).set({ ...glance });
    return true;
  } catch (err) {
    console.error('[glance] could not save the summary:', err);
    return false;
  }
}
