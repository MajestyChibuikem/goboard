// The projects events of /api/xp-event (moved out of api/xp-event.ts unchanged).
import { syncBadgesSafe } from '../badges.js';
import { postToDiscord, postToProjectThread, type DiscordEvent } from '../discord.js';
import type { XpEventContext } from './context.js';

const STATUS_LABELS: Record<string, string> = { idea: 'Idea', 'in-progress': 'Building', beta: 'Beta', launched: 'Launched' };

/** PROJECT_SUBMITTED */
export async function handleProjectSubmitted(ctx: XpEventContext) {
  const { res, db, callerUid, projectId } = ctx;
    if (!projectId || typeof projectId !== 'string') {
      return res.status(400).json({ error: 'projectId is required.' });
    }

    const projectRef = db.collection('projects').doc(projectId);
    const projectSnap = await projectRef.get();
    if (!projectSnap.exists) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const project = projectSnap.data() || {};
    if (project.authorUid !== callerUid) {
      return res.status(403).json({ error: 'Only the project author can report project submission.' });
    }

    // Submission XP (and the first-project bonus) is paid when an admin approves
    // the project, so rejected or deleted junk submissions earn nothing.
    const authorSnap = await db.collection('users').doc(callerUid).get();
    const freshAuthorData = authorSnap.data() || {};
    return res.status(200).json({
      success: true,
      awarded: 0,
      reason: 'PAID_ON_APPROVAL',
      newTotalXp: Number(freshAuthorData.xp) || 0,
      newTotalSeasonXp: Number(freshAuthorData.seasonXp) || 0,
    });
}

/** PROJECT_APPROVED */
export async function handleProjectApproved(ctx: XpEventContext) {
  const { res, db, today, callerUid, authResult, projectId, isAdminCaller, XP_VALUES, readXpGrantState, XpTransactionAccumulator } = ctx;
    if (!projectId || typeof projectId !== 'string') {
      return res.status(400).json({ error: 'projectId is required.' });
    }

    if (!(await isAdminCaller(authResult, db))) {
      return res.status(403).json({ error: 'Only administrators can award approval XP.' });
    }

    const projectRef = db.collection('projects').doc(projectId);
    const projectSnap = await projectRef.get();
    if (!projectSnap.exists) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const project = projectSnap.data() || {};
    const authorUid = project.authorUid;
    if (!authorUid) {
      return res.status(400).json({ error: 'Project has no authorUid.' });
    }

    if (project.approvalStatus !== 'approved') {
      return res.status(409).json({ error: 'Project is not approved.' });
    }

    // Approval pays the submission XP, the one-time first-project bonus and the
    // approval XP. Each has its own ledger entry, so projects that were already
    // paid their submission XP under the old rule are never paid twice.
    let awarded = 0;
    await db.runTransaction(async (tx) => {
      const grants: Array<{ ledgerId: string; amount: number; reason: string }> = [
        { ledgerId: `submit_${projectId}`, amount: XP_VALUES.SUBMIT_PROJECT, reason: 'SUBMIT_PROJECT' },
        { ledgerId: `first_${authorUid}`, amount: XP_VALUES.FIRST_PROJECT, reason: 'FIRST_PROJECT' },
        { ledgerId: `approve_${projectId}`, amount: XP_VALUES.PROJECT_APPROVED, reason: 'PROJECT_APPROVED' },
      ];
      // All reads first (Firestore transactions require reads before writes).
      const reads = [];
      for (const g of grants) {
        // Admin approvals bypass the daily cap.
        reads.push(await readXpGrantState(tx, db, g.ledgerId, authorUid, g.amount, today, true));
      }

      const acc = new XpTransactionAccumulator();
      grants.forEach((g, i) => {
        awarded += acc.addGrant(db, g.ledgerId, authorUid, reads[i], g.reason, today, {
          projectId,
          approvedBy: callerUid,
        });
      });
      acc.apply(tx, db);
    });

    const newBadges = await syncBadgesSafe(db, authorUid);
    const authorSnap = await db.collection('users').doc(authorUid).get();
    const freshAuthorData = authorSnap.data() || {};

    // Announce first approvals only (the XP grant is idempotent, so awarded > 0 once).
    // With the projects forum set up, the approval opens the project's own thread.
    if (awarded > 0) {
      const approved: DiscordEvent & { kind: 'project_approved' } = {
        kind: 'project_approved',
        title: String(project.title || 'Untitled project'),
        slug: project.slug || null,
        projectId,
        author: String(freshAuthorData.displayName || project.displayName || project.studentName || 'A student'),
        authorHandle: freshAuthorData.handle || null,
        description: typeof project.description === 'string' ? project.description : undefined,
      };
      if ((await postToProjectThread(db, approved)) === 'no-forum-webhook') await postToDiscord(approved);
    }
    const newTotalXp = Number(freshAuthorData.xp) || 0;
    const newTotalSeasonXp = Number(freshAuthorData.seasonXp) || 0;

    return res.status(200).json({
      success: true,
      awarded,
      newTotalXp,
      newTotalSeasonXp,
      newBadges,
    });
}

/** PROJECT_UPDATE_POSTED / PROJECT_STATUS_CHANGED */
export async function handleProjectUpdateOrStatus(ctx: XpEventContext) {
  const { req, res, db, FieldValue, callerUid, authResult, type, projectId, isAdminCaller } = ctx;
    const updateId = req.body?.updateId;
    if (!projectId || typeof projectId !== 'string') {
      return res.status(400).json({ error: 'projectId is required.' });
    }
    if (type === 'PROJECT_UPDATE_POSTED' && (!updateId || typeof updateId !== 'string')) {
      return res.status(400).json({ error: 'updateId is required.' });
    }

    const projectSnap = await db.collection('projects').doc(projectId).get();
    if (!projectSnap.exists) return res.status(404).json({ error: 'Project not found.' });
    const project = projectSnap.data() || {};

    if (project.authorUid !== callerUid) {
      if (!(await isAdminCaller(authResult, db))) {
        return res.status(403).json({ error: 'Only the project author or an admin can do this.' });
      }
    }
    const tag = `[discord-thread] ${type} project=${projectId}:`;
    if (project.approvalStatus !== 'approved' || project.isSuspended) {
      console.log(tag, 'skipped, project is not approved or is suspended');
      return res.status(200).json({ success: true, awarded: 0, reason: 'NOT_PUBLIC' });
    }

    // Claim the post first so retries and repeats can't post it twice
    const threadRef = db.collection('discordThreads').doc(projectId);
    const claimKey = type === 'PROJECT_UPDATE_POSTED' ? `update:${updateId}` : `status:${project.status}`;
    const claimed = await db.runTransaction(async (tx: any) => {
      const snap = await tx.get(threadRef);
      const data = snap.exists ? snap.data() || {} : {};
      if (type === 'PROJECT_UPDATE_POSTED') {
        if ((data.postedUpdateIds || []).includes(updateId)) return false;
        tx.set(threadRef, { postedUpdateIds: FieldValue.arrayUnion(updateId) }, { merge: true });
      } else {
        // The client reports only real changes; skip a stage that was already posted
        if (data.lastStatus === project.status) return false;
        tx.set(threadRef, { lastStatus: project.status || null }, { merge: true });
      }
      return true;
    });
    if (!claimed) {
      console.log(tag, 'skipped, already posted', claimKey);
      return res.status(200).json({ success: true, awarded: 0, reason: 'ALREADY_POSTED', claimKey });
    }

    const authorSnap = project.authorUid ? await db.collection('users').doc(project.authorUid).get() : null;
    const author = authorSnap?.data() || {};
    const title = String(project.title || 'Untitled project');
    let discord: Awaited<ReturnType<typeof postToProjectThread>> = 'failed';
    const intro: DiscordEvent = {
      kind: 'project_approved',
      title,
      slug: project.slug || null,
      projectId,
      author: String(author.displayName || project.displayName || project.studentName || 'A student'),
      authorHandle: author.handle || null,
      description: typeof project.description === 'string' ? project.description : undefined,
    };

    if (type === 'PROJECT_UPDATE_POSTED') {
      const update = (Array.isArray(project.updates) ? project.updates : []).find((u: any) => u?.id === updateId);
      if (!update) {
        console.warn(tag, 'update', updateId, 'not found on the project');
        return res.status(404).json({ error: 'Update not found.' });
      }
      discord = await postToProjectThread(
        db,
        {
          kind: 'project_update',
          title,
          slug: project.slug || null,
          projectId,
          milestone: update.milestone || null,
          content: String(update.content || ''),
          imageUrl: update.imageUrl || null,
        },
        intro
      );
    } else {
      discord = await postToProjectThread(
        db,
        {
          kind: 'project_status',
          title,
          slug: project.slug || null,
          projectId,
          statusLabel: STATUS_LABELS[project.status] || String(project.status || ''),
        },
        intro
      );
    }
    // Lets a failed post be retried, and tells the client what happened
    if (discord !== 'posted-in-thread' && discord !== 'created-thread') {
      await threadRef.set(
        type === 'PROJECT_UPDATE_POSTED'
          ? { postedUpdateIds: FieldValue.arrayRemove(updateId) }
          : { lastStatus: null },
        { merge: true }
      );
    }
    return res.status(200).json({ success: true, awarded: 0, discord });
}
