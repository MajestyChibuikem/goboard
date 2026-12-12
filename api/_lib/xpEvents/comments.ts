// The comments events of /api/xp-event (moved out of api/xp-event.ts unchanged).
import { postToProjectThread } from '../discord.js';
import type { XpEventContext } from './context.js';

/**
 * Posts a project comment into the project's Discord forum thread: approved, live
 * projects only, and each comment once (claimed first, released again if Discord
 * didn't take it). Never throws.
 */
async function shareCommentInThread(db: any, FieldValue: any, projectId: string, project: any, comment: any) {
  const tag = `[discord-thread] project_comment project=${projectId}:`;
  try {
    if (project.approvalStatus !== 'approved' || project.isSuspended) {
      console.log(tag, 'skipped, project is not approved or is suspended');
      return;
    }
    const threadRef = db.collection('discordThreads').doc(projectId);
    const claimed = await db.runTransaction(async (tx: any) => {
      const snap = await tx.get(threadRef);
      if ((snap.exists ? snap.data()?.postedCommentIds || [] : []).includes(comment.id)) return false;
      tx.set(threadRef, { postedCommentIds: FieldValue.arrayUnion(comment.id) }, { merge: true });
      return true;
    });
    if (!claimed) {
      console.log(tag, 'skipped, already posted', comment.id);
      return;
    }

    const comments: any[] = Array.isArray(project.comments) ? project.comments : [];
    const updates: any[] = Array.isArray(project.updates) ? project.updates : [];
    let context: string | null = null;
    if (comment.parentCommentId) {
      const parent = comments.find((c) => c.id === comment.parentCommentId);
      context = parent?.author ? `replied to ${parent.author}` : 'replied';
    } else if (comment.parentCommit?.shortSha) {
      context = `commented on commit ${comment.parentCommit.shortSha}`;
    } else if (comment.parentUpdateId) {
      const update = updates.find((u) => u.id === comment.parentUpdateId);
      context = update?.milestone ? `commented on the milestone "${update.milestone}"` : 'commented on an update';
    }

    const title = String(project.title || 'Untitled project');
    const authorSnap = project.authorUid ? await db.collection('users').doc(project.authorUid).get() : null;
    const owner = authorSnap?.data() || {};
    const outcome = await postToProjectThread(
      db,
      {
        kind: 'project_comment',
        title,
        slug: project.slug || null,
        projectId,
        author: String(comment.author || 'A student'),
        content: String(comment.content || ''),
        context,
      },
      {
        kind: 'project_approved',
        title,
        slug: project.slug || null,
        projectId,
        author: String(owner.displayName || project.displayName || project.studentName || 'A student'),
        authorHandle: owner.handle || null,
        description: typeof project.description === 'string' ? project.description : undefined,
      }
    );
    if (outcome !== 'posted-in-thread' && outcome !== 'created-thread') {
      await threadRef.set({ postedCommentIds: FieldValue.arrayRemove(comment.id) }, { merge: true });
    }
  } catch (err: any) {
    console.warn(tag, 'failed:', err?.message || err);
  }
}

/** COMMENT_POSTED */
export async function handleCommentPosted(ctx: XpEventContext) {
  const { res, db, FieldValue, today, callerUid, projectId, targetType, targetId, commentId, XP_VALUES, XP_LIMITS, readXpGrantState, XpTransactionAccumulator } = ctx;
    const collectionName = targetType === 'writing' ? 'writings' : 'projects';
    const docId = targetId || projectId;
    if (!docId || !commentId) {
      return res.status(400).json({ error: 'targetId (or projectId) and commentId are required.' });
    }

    const targetRef = db.collection(collectionName).doc(docId);
    const targetSnap = await targetRef.get();
    if (!targetSnap.exists) {
      return res.status(404).json({ error: 'Target post not found.' });
    }

    const targetData = targetSnap.data() || {};
    const comments = targetData.comments || [];
    const foundComment = comments.find((c: any) => c.id === commentId);
    if (!foundComment || foundComment.authorUid !== callerUid) {
      return res.status(400).json({ error: 'Valid comment authored by caller not found.' });
    }

    // Every project comment goes to the project's Discord thread, before the XP
    // checks below (which return early for comments that earn nothing).
    if (collectionName === 'projects') {
      await shareCommentInThread(db, FieldValue, docId, targetData, foundComment);
    }

    // Verify minimum votes threshold (3 likes)
    if ((targetData.likes || 0) < XP_LIMITS.MIN_VOTES_FOR_XP) {
      return res.status(200).json({ success: true, awarded: 0, reason: 'MIN_VOTES_NOT_REACHED' });
    }

    // Verify commenter account age (>= 7 days)
    const commenterDoc = await db.collection('users').doc(callerUid).get();
    const joinedAt = commenterDoc.data()?.joinedAt;
    if (joinedAt) {
      const joinedMs = joinedAt.toDate ? joinedAt.toDate().getTime() : new Date(joinedAt).getTime();
      const ageDays = (Date.now() - joinedMs) / (1000 * 60 * 60 * 24);
      if (ageDays < XP_LIMITS.MIN_ACCOUNT_AGE_DAYS) {
        return res.status(200).json({ success: true, awarded: 0, reason: 'ACCOUNT_TOO_NEW' });
      }
    }

    const authorUid = targetData.authorUid;
    const commenterLedgerId = `cgive_${docId}_${commentId}`;
    const authorLedgerId = `crecv_${docId}_${commentId}`;

    let totalAwarded = 0;
    await db.runTransaction(async (tx) => {
      // Pre-reads
      const commenterRead = await readXpGrantState(
        tx,
        db,
        commenterLedgerId,
        callerUid,
        XP_VALUES.LEAVE_COMMENT,
        today
      );

      let authorRead: any = null;
      if (authorUid && authorUid !== callerUid) {
        authorRead = await readXpGrantState(
          tx,
          db,
          authorLedgerId,
          authorUid,
          XP_VALUES.RECEIVE_COMMENT,
          today
        );
      }

      // Check commenter's daily comment cap
      const commenterData = commenterDoc.data() || {};
      const commentXpToday = commenterData.lastCommentXpDate === today ? (commenterData.commentXpToday || 0) : 0;
      let awardableCommenter = 0;
      if (commentXpToday < XP_LIMITS.COMMENT_XP_DAILY_CAP) {
        awardableCommenter = Math.min(
          commenterRead.grantAmount,
          XP_LIMITS.COMMENT_XP_DAILY_CAP - commentXpToday
        );
      }

      // Writes
      const acc = new XpTransactionAccumulator();

      if (awardableCommenter > 0) {
        commenterRead.grantAmount = awardableCommenter;
        const awardedCommenter = acc.addGrant(
          db,
          commenterLedgerId,
          callerUid,
          commenterRead,
          'LEAVE_COMMENT',
          today,
          { targetId: docId, commentId }
        );
        if (awardedCommenter > 0) {
          totalAwarded += awardedCommenter;
          acc.setUserExtraFields(callerUid, {
            commentXpToday: commentXpToday + awardedCommenter,
            lastCommentXpDate: today,
          });
        }
      }

      if (authorRead) {
        const awardedAuthor = acc.addGrant(
          db,
          authorLedgerId,
          authorUid,
          authorRead,
          'RECEIVE_COMMENT',
          today,
          { targetId: docId, commentId, commenterUid: callerUid }
        );
        totalAwarded += awardedAuthor;
      }

      acc.apply(tx, db);
    });

    return res.status(200).json({ success: true, awarded: totalAwarded });
}
