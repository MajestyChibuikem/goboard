// The votes events of /api/xp-event (moved out of api/xp-event.ts unchanged).

import type { XpEventContext } from './context.js';

/** VOTE_CAST */
export async function handleVoteCast(ctx: XpEventContext) {
  const { res, db, today, callerUid, projectId, XP_VALUES, XP_LIMITS, readXpGrantState, XpTransactionAccumulator } = ctx;
    if (!projectId || typeof projectId !== 'string') {
      return res.status(400).json({ error: 'projectId is required.' });
    }

    const projectRef = db.collection('projects').doc(projectId);
    const projectSnap = await projectRef.get();
    if (!projectSnap.exists) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const project = projectSnap.data() || {};
    const authorUid = project.authorUid;
    if (!authorUid || authorUid === callerUid) {
      return res.status(200).json({ success: true, awarded: 0, reason: 'SELF_OR_NO_AUTHOR' });
    }

    // Verify the vote document exists in Firestore
    const voteRef = db.collection('votes').doc(`${callerUid}_${projectId}`);
    const voteSnap = await voteRef.get();
    if (!voteSnap.exists) {
      return res.status(400).json({ error: 'Vote record not found.' });
    }

    // Verify voter account age (>= 7 days)
    const voterDoc = await db.collection('users').doc(callerUid).get();
    const joinedAt = voterDoc.data()?.joinedAt;
    if (joinedAt) {
      const joinedMs = joinedAt.toDate ? joinedAt.toDate().getTime() : new Date(joinedAt).getTime();
      const ageDays = (Date.now() - joinedMs) / (1000 * 60 * 60 * 24);
      if (ageDays < XP_LIMITS.MIN_ACCOUNT_AGE_DAYS) {
        return res.status(200).json({ success: true, awarded: 0, reason: 'ACCOUNT_TOO_NEW' });
      }
    }

    // Verify minimum votes threshold (3 likes)
    const likes = project.likes || 0;
    if (likes < XP_LIMITS.MIN_VOTES_FOR_XP) {
      return res.status(200).json({ success: true, awarded: 0, reason: 'MIN_VOTES_NOT_REACHED' });
    }

    const voteLedgerId = `vote_${callerUid}_${projectId}`;
    let awardedVote = 0;
    let awardedMilestones = 0;

    await db.runTransaction(async (tx) => {
      // Pre-reads
      const voteRead = await readXpGrantState(
        tx,
        db,
        voteLedgerId,
        authorUid,
        XP_VALUES.RECEIVE_VOTE,
        today
      );

      // Check milestones
      const currentAwarded: number[] = project.xpMilestonesAwarded || [];
      const m10Eligible = likes >= 10 && !currentAwarded.includes(10);
      const m50Eligible = likes >= 50 && !currentAwarded.includes(50);

      let m10Read: any = null;
      let m50Read: any = null;
      if (m10Eligible) {
        m10Read = await readXpGrantState(
          tx,
          db,
          `milestone_${projectId}_10`,
          authorUid,
          XP_VALUES.VOTE_MILESTONE_10,
          today
        );
      }
      if (m50Eligible) {
        m50Read = await readXpGrantState(
          tx,
          db,
          `milestone_${projectId}_50`,
          authorUid,
          XP_VALUES.VOTE_MILESTONE_50,
          today
        );
      }

      // Writes
      const acc = new XpTransactionAccumulator();
      awardedVote = acc.addGrant(
        db,
        voteLedgerId,
        authorUid,
        voteRead,
        'RECEIVE_VOTE',
        today,
        { projectId, voterUid: callerUid }
      );

      const updatedMilestones = [...currentAwarded];
      if (m10Read) {
        const m10Awarded = acc.addGrant(
          db,
          `milestone_${projectId}_10`,
          authorUid,
          m10Read,
          'VOTE_MILESTONE_10',
          today,
          { projectId }
        );
        if (m10Awarded > 0) {
          awardedMilestones += m10Awarded;
          updatedMilestones.push(10);
        }
      }
      if (m50Read) {
        const m50Awarded = acc.addGrant(
          db,
          `milestone_${projectId}_50`,
          authorUid,
          m50Read,
          'VOTE_MILESTONE_50',
          today,
          { projectId }
        );
        if (m50Awarded > 0) {
          awardedMilestones += m50Awarded;
          updatedMilestones.push(50);
        }
      }

      acc.apply(tx, db);

      if (updatedMilestones.length > currentAwarded.length) {
        tx.update(projectRef, { xpMilestonesAwarded: updatedMilestones });
      }
    });

    return res.status(200).json({ success: true, awarded: awardedVote + awardedMilestones });
}

/** WRITING_VOTE_CAST */
export async function handleWritingVoteCast(ctx: XpEventContext) {
  const { res, db, today, callerUid, writingId, XP_VALUES, XP_LIMITS, readXpGrantState, XpTransactionAccumulator } = ctx;
    if (!writingId || typeof writingId !== 'string') {
      return res.status(400).json({ error: 'writingId is required.' });
    }

    const writingRef = db.collection('writings').doc(writingId);
    const writingSnap = await writingRef.get();
    if (!writingSnap.exists) {
      return res.status(404).json({ error: 'Writing not found.' });
    }

    const writing = writingSnap.data() || {};
    const authorUid = writing.authorUid;
    if (!authorUid || authorUid === callerUid) {
      return res.status(200).json({ success: true, awarded: 0, reason: 'SELF_OR_NO_AUTHOR' });
    }

    const voteRef = db.collection('litVotes').doc(`${callerUid}_${writingId}`);
    const voteSnap = await voteRef.get();
    if (!voteSnap.exists) {
      return res.status(400).json({ error: 'Lit vote record not found.' });
    }

    const voterDoc = await db.collection('users').doc(callerUid).get();
    const joinedAt = voterDoc.data()?.joinedAt;
    if (joinedAt) {
      const joinedMs = joinedAt.toDate ? joinedAt.toDate().getTime() : new Date(joinedAt).getTime();
      const ageDays = (Date.now() - joinedMs) / (1000 * 60 * 60 * 24);
      if (ageDays < XP_LIMITS.MIN_ACCOUNT_AGE_DAYS) {
        return res.status(200).json({ success: true, awarded: 0, reason: 'ACCOUNT_TOO_NEW' });
      }
    }

    if ((writing.likes || 0) < XP_LIMITS.MIN_VOTES_FOR_XP) {
      return res.status(200).json({ success: true, awarded: 0, reason: 'MIN_VOTES_NOT_REACHED' });
    }

    const voteLedgerId = `wvote_${callerUid}_${writingId}`;
    let awardedVote = 0;
    await db.runTransaction(async (tx) => {
      const voteRead = await readXpGrantState(
        tx,
        db,
        voteLedgerId,
        authorUid,
        XP_VALUES.RECEIVE_VOTE,
        today
      );

      const acc = new XpTransactionAccumulator();
      awardedVote = acc.addGrant(
        db,
        voteLedgerId,
        authorUid,
        voteRead,
        'RECEIVE_VOTE',
        today,
        { writingId, voterUid: callerUid }
      );
      acc.apply(tx, db);
    });

    return res.status(200).json({ success: true, awarded: awardedVote });
}
