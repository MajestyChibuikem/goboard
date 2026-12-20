// Storage for the private feedback a student gets on their project (issue #98, part 2).
//
// projectFeedback/{projectId} holds one piece of feedback per project, for the
// version in `contentHash` (the same hash as the moderation report, so an edit to the
// title, description, tech stack or links gets new feedback). Only the server writes
// it; the author and admins can read it (firestore.rules).

import { toStudentFeedback, type StudentFeedback } from '../../shared/studentFeedback.js';

const COLLECTION = 'projectFeedback';

export async function readSavedFeedback(db: FirebaseFirestore.Firestore, projectId: string): Promise<StudentFeedback | null> {
  try {
    const snap = await db.collection(COLLECTION).doc(projectId).get();
    return snap.exists ? toStudentFeedback(snap.data()) : null;
  } catch (err) {
    console.warn('[feedback] could not read the saved feedback:', err);
    return null;
  }
}

/** Returns false if the save failed; the caller still has the feedback to send back. */
export async function saveFeedback(db: FirebaseFirestore.Firestore, projectId: string, feedback: StudentFeedback): Promise<boolean> {
  try {
    await db.collection(COLLECTION).doc(projectId).set({ ...feedback });
    return true;
  } catch (err) {
    console.error('[feedback] could not save the feedback:', err);
    return false;
  }
}
