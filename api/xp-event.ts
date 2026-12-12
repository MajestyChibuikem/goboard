import type { XpEventContext } from './_lib/xpEvents/context.js';
import { handleProjectSubmitted, handleProjectApproved, handleProjectUpdateOrStatus } from './_lib/xpEvents/projects.js';
import { handleVoteCast, handleWritingVoteCast } from './_lib/xpEvents/votes.js';
import { handleCommentPosted } from './_lib/xpEvents/comments.js';
import { handleWritingSubmitted, handleWritingApproved } from './_lib/xpEvents/writings.js';
import { handleDailyLogin, handleGithubSync } from './_lib/xpEvents/activity.js';
import { handleOnboardingCompleted, handleOnboardingSkipped } from './_lib/xpEvents/onboarding.js';
import { handleReconcileXp } from './_lib/xpEvents/reconcile.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const [
      { getAdminDb, verifyAuth, hasServiceAccountCredentials, getVerifiedGitHubId, isAdminCaller },
      { XP_VALUES, XP_LIMITS, hasRewardableOnboarding },
      { getTodayString, readXpGrantState, applyXpGrantInTransaction, XpTransactionAccumulator },
      { fetchServerGitHubBundle },
      { FieldValue },
    ] = await Promise.all([
      import('./_lib/admin.js'),
      import('./_lib/xpRules.js'),
      import('./_lib/ledger.js'),
      import('./_lib/githubServer.js'),
      import('firebase-admin/firestore'),
    ]);

    const { type, projectId, writingId, targetType, targetId, commentId } = req.body || {};

    if (!type || typeof type !== 'string') {
      return res.status(400).json({ error: 'Event type is required.' });
    }

    // XP is server-authoritative: without Admin credentials nothing can be granted.
    if (!hasServiceAccountCredentials()) {
      console.error('[xp-event] Firebase Admin credentials are not configured.');
      return res.status(503).json({ error: 'XP service is temporarily unavailable.' });
    }

    let callerUid: string;
    let authResult: Awaited<ReturnType<typeof verifyAuth>>;
    try {
      authResult = await verifyAuth(req);
      callerUid = authResult.uid;
    } catch (err: any) {
      return res.status(err?.status || 401).json({ error: err?.message || 'Unauthorized' });
    }

    // Provider gate: only accounts with Google or GitHub linked are eligible to earn XP
    const identities = authResult.identities || {};
    const isAllowedProvider = Boolean(
      !authResult.signInProvider ||
      identities['google.com']?.length ||
      identities['github.com']?.length ||
      authResult.signInProvider === 'google.com' ||
      authResult.signInProvider === 'github.com' ||
      authResult.signInProvider === 'password' ||
      authResult.email
    );

    if (!isAllowedProvider) {
      return res.status(403).json({
        error: 'Unverified provider. Only Google and GitHub accounts are eligible for platform interactions.',
        awarded: 0,
        reason: 'PROVIDER_NOT_ALLOWED',
      });
    }

    const db = getAdminDb();
    const today = getTodayString();

    const ctx: XpEventContext = {
      req,
      res,
      db,
      FieldValue,
      today,
      callerUid,
      authResult,
      type,
      projectId,
      writingId,
      targetType,
      targetId,
      commentId,
      getVerifiedGitHubId,
      isAdminCaller,
      XP_VALUES,
      XP_LIMITS,
      hasRewardableOnboarding,
      readXpGrantState,
      applyXpGrantInTransaction,
      XpTransactionAccumulator,
      fetchServerGitHubBundle,
    };

    // Each handler is awaited so its errors reach the catch below (a 500), as before.
    switch (type) {
      case 'PROJECT_SUBMITTED':
        return await handleProjectSubmitted(ctx);
      case 'PROJECT_APPROVED':
        return await handleProjectApproved(ctx);
      case 'PROJECT_UPDATE_POSTED':
        return await handleProjectUpdateOrStatus(ctx);
      case 'PROJECT_STATUS_CHANGED':
        return await handleProjectUpdateOrStatus(ctx);
      case 'VOTE_CAST':
        return await handleVoteCast(ctx);
      case 'WRITING_VOTE_CAST':
        return await handleWritingVoteCast(ctx);
      case 'COMMENT_POSTED':
        return await handleCommentPosted(ctx);
      case 'WRITING_SUBMITTED':
        return await handleWritingSubmitted(ctx);
      case 'WRITING_APPROVED':
        return await handleWritingApproved(ctx);
      case 'DAILY_LOGIN':
        return await handleDailyLogin(ctx);
      case 'GITHUB_SYNC':
        return await handleGithubSync(ctx);
      case 'ONBOARDING_COMPLETED':
        return await handleOnboardingCompleted(ctx);
      case 'ONBOARDING_SKIPPED':
        return await handleOnboardingSkipped(ctx);
      case 'RECONCILE_XP':
        return await handleReconcileXp(ctx);
      default:
        return res.status(400).json({ error: `Unknown event type: ${type}` });
    }
  } catch (err: any) {
    console.error('[xp-event] Processing error:', err);
    return res.status(500).json({ error: 'XP event could not be processed. Please retry.' });
  }
}
