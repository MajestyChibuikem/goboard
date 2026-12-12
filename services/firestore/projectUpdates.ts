import {
  collection,
  doc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  collectionGroup,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { reportXpEvent } from '../xpClient';
import { Project, ProjectUpdate, ProjectStatus } from '../../types';
import { STATUS_CONFIG } from '../../constants';
import { canPostUpdate } from './profiles';
import { updateProjectField } from './projects';

// ─── Project Updates (Build Journey) ───

export async function addProjectUpdate(projectId: string, update: ProjectUpdate, userId: string) {
  // Check if user has permission to post update
  const hasPermission = await canPostUpdate(projectId, userId);
  if (!hasPermission) {
    throw new Error('Only the project creator and admins can post updates');
  }

  const projectRef = doc(db, 'projects', projectId);
  const snap = await getDoc(projectRef);
  if (!snap.exists()) throw new Error('Project not found');

  // Filter out undefined values before storing
  const cleanUpdate = Object.fromEntries(
    Object.entries(update).filter(([, v]) => v !== undefined)
  );

  const project = snap.data();
  const current = project.updates || [];
  await updateDoc(projectRef, {
    updates: [...current, cleanUpdate],
  });

  // Not awaited: the update is saved; watchers are told in the background
  void notifyProjectWatchers(projectId, project, {
    type: 'project_update',
    message: update.milestone
      ? `${project.title} reached a milestone: ${update.milestone}`
      : `${project.title} posted an update`,
    previewText: (update.content || '').substring(0, 100),
  });
  // Share it in the project's Discord thread (the server checks and posts once)
  if (project.approvalStatus === 'approved' && !project.isSuspended) {
    reportXpEvent({ type: 'PROJECT_UPDATE_POSTED', projectId, updateId: update.id }).catch(() => {});
  }
}

export async function updateProjectStatus(projectId: string, status: ProjectStatus) {
  const snap = await getDoc(doc(db, 'projects', projectId));
  const before = snap.exists() ? snap.data() : null;
  await updateProjectField(projectId, { status });

  if (before && before.status !== status) {
    const label = STATUS_CONFIG[status]?.label || status;
    void notifyProjectWatchers(projectId, before, {
      type: 'project_status',
      message: `${before.title} moved to ${label}`,
      previewText: `Now in the ${label} stage.`,
    });
    if (before.approvalStatus === 'approved' && !before.isSuspended) {
      reportXpEvent({ type: 'PROJECT_STATUS_CHANGED', projectId }).catch(() => {});
    }
  }
}

/**
 * Tells everyone who favourited (watches) a project about an update or stage change.
 * Runs in the poster's browser: favourites are readable by signed-in users, and anyone
 * signed in may create a notification in their own name. Never throws, so a failed
 * notification can't fail the update itself.
 */
async function notifyProjectWatchers(
  projectId: string,
  project: { title?: string },
  note: { type: 'project_update' | 'project_status'; message: string; previewText: string }
) {
  const me = auth.currentUser;
  if (!me) return;
  try {
    const watchers = await getDocs(query(collectionGroup(db, 'favorites'), where('projectId', '==', projectId)));
    const uids = [...new Set(watchers.docs.map(d => d.ref.parent.parent?.id).filter((u): u is string => !!u && u !== me.uid))];
    if (uids.length === 0) return;

    const myProfile = await getDoc(doc(db, 'users', me.uid)).catch(() => null);
    const myName = (myProfile?.exists() && myProfile.data().displayName) || me.displayName || 'A student';
    const now = new Date().toISOString();
    // Kept for a week, like collaboration requests, so watchers who visit weekly still see it
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    // Firestore batches hold up to 500 writes
    for (let i = 0; i < uids.length; i += 450) {
      const batch = writeBatch(db);
      uids.slice(i, i + 450).forEach(uid => {
        batch.set(doc(collection(db, 'users', uid, 'notifications')), {
          type: note.type,
          userId: uid,
          triggerUid: me.uid,
          triggerDisplayName: myName,
          projectId,
          projectTitle: project.title || 'A project',
          message: note.message,
          previewText: note.previewText,
          viewedAt: null,
          link: { type: 'project', id: projectId },
          createdAt: now,
          expiresAt,
        });
      });
      await batch.commit();
    }
  } catch (err) {
    console.warn('Could not notify project watchers:', err);
  }
}
