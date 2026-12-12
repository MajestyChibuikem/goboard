// The writings events of /api/xp-event (moved out of api/xp-event.ts unchanged).

import type { XpEventContext } from './context.js';

/** WRITING_SUBMITTED */
export async function handleWritingSubmitted(ctx: XpEventContext) {
  const { res, db, callerUid, writingId } = ctx;
    if (!writingId || typeof writingId !== 'string') {
      return res.status(400).json({ error: 'writingId is required.' });
    }

    const writingRef = db.collection('writings').doc(writingId);
    const writingSnap = await writingRef.get();
    if (!writingSnap.exists) {
      return res.status(404).json({ error: 'Writing not found.' });
    }

    const writing = writingSnap.data() || {};
    if (writing.authorUid !== callerUid) {
      return res.status(403).json({ error: 'Only the writing author can report submission.' });
    }

    // Submission XP is paid when an admin approves the writing.
    return res.status(200).json({ success: true, awarded: 0, reason: 'PAID_ON_APPROVAL' });
}

/** WRITING_APPROVED */
export async function handleWritingApproved(ctx: XpEventContext) {
  const { res, db, today, callerUid, authResult, writingId, isAdminCaller, XP_VALUES, readXpGrantState, XpTransactionAccumulator } = ctx;
    if (!writingId || typeof writingId !== 'string') {
      return res.status(400).json({ error: 'writingId is required.' });
    }

    if (!(await isAdminCaller(authResult, db))) {
      return res.status(403).json({ error: 'Only administrators can award approval XP.' });
    }

    const writingRef = db.collection('writings').doc(writingId);
    const writingSnap = await writingRef.get();
    if (!writingSnap.exists) {
      return res.status(404).json({ error: 'Writing not found.' });
    }

    const writing = writingSnap.data() || {};
    const authorUid = writing.authorUid;
    if (!authorUid) {
      return res.status(400).json({ error: 'Writing has no authorUid.' });
    }

    if (writing.approvalStatus !== 'approved') {
      return res.status(409).json({ error: 'Writing is not approved.' });
    }

    // Approval pays the submission XP and the approval XP. Writings paid their
    // submission XP under the old rule (wsubmit_ or the reconcile's
    // submit_writing_ entry) are not paid again.
    let awarded = 0;
    await db.runTransaction(async (tx) => {
      const legacySubmit = await tx.get(db.collection('xpLedger').doc(`submit_writing_${writingId}`));
      const submitRead = await readXpGrantState(
        tx,
        db,
        `wsubmit_${writingId}`,
        authorUid,
        XP_VALUES.SUBMIT_PROJECT,
        today,
        true
      );
      const approveRead = await readXpGrantState(
        tx,
        db,
        `wapprove_${writingId}`,
        authorUid,
        XP_VALUES.PROJECT_APPROVED,
        today,
        true
      );

      const acc = new XpTransactionAccumulator();
      if (!legacySubmit.exists) {
        awarded += acc.addGrant(db, `wsubmit_${writingId}`, authorUid, submitRead, 'SUBMIT_PROJECT', today, {
          writingId,
          approvedBy: callerUid,
        });
      }
      awarded += acc.addGrant(db, `wapprove_${writingId}`, authorUid, approveRead, 'PROJECT_APPROVED', today, {
        writingId,
        approvedBy: callerUid,
      });
      acc.apply(tx, db);
    });

    const authorSnap = await db.collection('users').doc(authorUid).get();
    const freshAuthorData = authorSnap.data() || {};
    const newTotalXp = Number(freshAuthorData.xp) || 0;
    const newTotalSeasonXp = Number(freshAuthorData.seasonXp) || 0;

    return res.status(200).json({
      success: true,
      awarded,
      newTotalXp,
      newTotalSeasonXp,
    });
}
