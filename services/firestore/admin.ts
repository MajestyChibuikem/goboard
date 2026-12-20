import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { reportXpEvent } from '../xpClient';
import { Project } from '../../types';
import { createNotification } from './notifications';
import { subscribeToProjects, updateProjectField } from './projects';

// ─── Admin ───

export async function approveProject(projectId: string) {
  const projectRef = doc(db, 'projects', projectId);
  const projectSnap = await getDoc(projectRef);

  await updateProjectField(projectId, { approvalStatus: 'approved' });

  // Create notification for project author
  if (projectSnap.exists()) {
    const project = projectSnap.data();
    if (project.authorUid) {
      await createNotification({
        type: 'approval',
        userId: project.authorUid,
        triggerUid: 'ADMIN',
        triggerDisplayName: 'Admin',
        projectId,
        projectTitle: project.title,
        message: `Your project "${project.title}" has been approved!`,
        previewText: project.description.substring(0, 100),
        viewedAt: null,
        link: {
          type: 'project',
          id: projectId,
        },
      });

      // Report project approval to server-authoritative XP engine (with ledger-backed client fallback)
      await reportXpEvent({ type: 'PROJECT_APPROVED', projectId }).catch(console.warn);
    }
  }
}

export async function rejectProject(projectId: string, reason: string, code: string = 'other') {
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    throw new Error('A rejection reason is required so the student knows what to fix.');
  }
  const projectRef = doc(db, 'projects', projectId);
  const projectSnap = await getDoc(projectRef);

  await updateProjectField(projectId, {
    approvalStatus: 'rejected',
    rejectionReason: trimmedReason,
    rejectionCode: code,
    rejectedAt: new Date().toISOString(),
  });

  // Create notification for project author
  if (projectSnap.exists()) {
    const project = projectSnap.data();
    if (project.authorUid) {
      await createNotification({
        type: 'rejection',
        userId: project.authorUid,
        triggerUid: 'ADMIN',
        triggerDisplayName: 'Admin',
        projectId,
        projectTitle: project.title,
        message: `Your project "${project.title}" was not approved. Open it to see why and resubmit.`,
        previewText: trimmedReason,
        viewedAt: null,
        link: {
          type: 'project',
          id: projectId,
        },
      });
    }
  }
}

/** Author sends a rejected project back to the review queue (after fixing it). */
export async function resubmitProject(projectId: string): Promise<void> {
  await updateDoc(doc(db, 'projects', projectId), {
    approvalStatus: 'pending',
    resubmittedAt: new Date().toISOString(),
  });
}

export async function suspendProject(
  projectId: string,
  adminUid: string,
  reason: string
): Promise<void> {
  const projectRef = doc(db, 'projects', projectId);
  const projectSnap = await getDoc(projectRef);

  if (!projectSnap.exists()) throw new Error('Project not found');
  const project = projectSnap.data();

  // Update project with suspension
  await updateDoc(projectRef, {
    isSuspended: true,
    suspendedBy: adminUid,
    suspendedAt: new Date().toISOString(),
    suspensionReason: reason,
  });

  // Create notification for project author
  if (project.authorUid && project.authorUid !== adminUid) {
    await createNotification({
      type: 'suspension',
      userId: project.authorUid,
      triggerUid: adminUid,
      triggerDisplayName: 'Admin',
      projectId,
      projectTitle: project.title,
      message: `Your project "${project.title}" has been suspended`,
      previewText: reason,
      viewedAt: null,
      link: {
        type: 'project',
        id: projectId,
      },
    });
  }
}

export async function restoreProject(
  projectId: string,
  adminUid: string
): Promise<void> {
  const projectRef = doc(db, 'projects', projectId);
  const projectSnap = await getDoc(projectRef);

  if (!projectSnap.exists()) throw new Error('Project not found');
  const project = projectSnap.data();

  // Remove suspension
  await updateDoc(projectRef, {
    isSuspended: false,
    suspendedBy: null,
    suspendedAt: null,
    suspensionReason: null,
  });

  // Create notification for project author
  if (project.authorUid && project.authorUid !== adminUid) {
    await createNotification({
      type: 'approval',
      userId: project.authorUid,
      triggerUid: adminUid,
      triggerDisplayName: 'Admin',
      projectId,
      projectTitle: project.title,
      message: `Your project "${project.title}" has been restored`,
      previewText: 'Your project is now visible to all users',
      viewedAt: null,
      link: {
        type: 'project',
        id: projectId,
      },
    });
  }
}

export async function updateProjectDescription(
  projectId: string,
  userId: string,
  newDescription: string
): Promise<void> {
  const projectRef = doc(db, 'projects', projectId);
  const projectSnap = await getDoc(projectRef);

  if (!projectSnap.exists()) throw new Error('Project not found');
  const project = projectSnap.data();

  // Only allow author to edit
  if (project.authorUid !== userId) {
    throw new Error('Only the project author can edit the description');
  }

  // Update project description
  await updateDoc(projectRef, {
    description: newDescription,
  });
}

export async function updateProjectDetails(
  projectId: string,
  userId: string,
  fields: { demoUrl?: string; websiteUrl?: string; imageUrl?: string; summary?: string }
): Promise<void> {
  const projectRef = doc(db, 'projects', projectId);
  const projectSnap = await getDoc(projectRef);

  if (!projectSnap.exists()) throw new Error('Project not found');
  const project = projectSnap.data();

  if (project.authorUid !== userId) {
    throw new Error('Only the project author can edit project details');
  }

  await updateDoc(projectRef, fields);
}

/** Projects waiting for review. See subscribeToProjects for what `fromCache` means. */
export function subscribeToPendingProjects(
  callback: (projects: Project[], info: { fromCache: boolean }) => void,
  onError?: (err: unknown) => void
) {
  return subscribeToProjects(callback, 'pending', false, undefined, onError);
}
