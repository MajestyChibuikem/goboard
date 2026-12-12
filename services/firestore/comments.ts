import {
  doc,
  updateDoc,
  getDoc,
  arrayUnion,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { reportDataError } from '../dataErrors';
import { reportXpEvent } from '../xpClient';
import { Project, Comment } from '../../types';
import {
  createNotification,
  normalizeCommentMentions,
  normalizeCommentParentRefs,
  notifyCommentMentions,
} from './notifications';

// ─── Comments ───

export async function addComment(projectId: string, comment: Comment) {
  const projectRef = doc(db, 'projects', projectId);
  const snap = await getDoc(projectRef);
  if (!snap.exists()) throw Object.assign(new Error('Project not found'), { code: 'not-found' });

  normalizeCommentParentRefs(comment);
  normalizeCommentMentions(comment);
  const notified = new Set<string>();

  const project = snap.data();
  const current = snap.data().comments || [];
  await updateDoc(projectRef, {
    comments: arrayUnion(comment),
  });

  // The comment is saved. Notifications are extras: if they fail, the comment
  // still posted, so don't report it as a failed comment.
  try {
    // Create notification for project author if this is a root comment (not a reply)
    if (!comment.parentCommentId && comment.authorUid && project.authorUid && comment.authorUid !== project.authorUid) {
      notified.add(project.authorUid);
      await createNotification({
        type: 'comment',
        userId: project.authorUid,
        triggerUid: comment.authorUid,
        triggerDisplayName: comment.author,
        projectId,
        projectTitle: project.title,
        commentId: comment.id,
        ...(comment.parentUpdateId && { parentUpdateId: comment.parentUpdateId }),
        message: comment.parentCommit
          ? `${comment.author} commented on commit ${comment.parentCommit.shortSha}`
          : comment.parentUpdateId
          ? `${comment.author} commented on your update`
          : `${comment.author} commented on your project`,
        previewText: comment.content.substring(0, 100),
        viewedAt: null,
        link: {
          type: 'project',
          id: projectId,
        },
      });
    }

    // Create notification for parent comment author if this is a reply
    if (comment.parentCommentId && comment.authorUid) {
      const parentComment = current.find((c: Comment) => c.id === comment.parentCommentId);
      if (parentComment && parentComment.authorUid && parentComment.authorUid !== comment.authorUid) {
        notified.add(parentComment.authorUid);
        await createNotification({
          type: 'reply',
          userId: parentComment.authorUid,
          triggerUid: comment.authorUid,
          triggerDisplayName: comment.author,
          projectId,
          projectTitle: project.title,
          commentId: comment.id,
          parentCommentId: comment.parentCommentId,
          message: `${comment.author} replied to your comment`,
          previewText: comment.content.substring(0, 100),
          viewedAt: null,
          link: {
            type: 'project',
            id: projectId,
          },
        });
      }
    }

    // Tell everyone tagged with @ (skipping anyone already notified above)
    await notifyCommentMentions(comment, notified, {
      projectId,
      projectTitle: project.title,
      link: { type: 'project', id: projectId },
    });
  } catch (err) {
    reportDataError('comment-notify', err);
  }
}

// ─── XP ───

// ─── Comment XP ───

export async function awardCommentXP(
  commenterId: string,
  targetId: string,
  authorUid?: string,
  targetType: 'project' | 'writing' = 'project',
  commentId?: string
) {
  return reportXpEvent({
    type: 'COMMENT_POSTED',
    targetType,
    targetId,
    commentId,
  });
}
