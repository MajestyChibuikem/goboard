import type { FieldValue } from 'firebase-admin/firestore';
import type * as Admin from '../admin.js';
import type * as XpRules from '../xpRules.js';
import type * as Ledger from '../ledger.js';
import type * as GitHubServer from '../githubServer.js';

/**
 * What every /api/xp-event handler gets: the request and response, the database,
 * the verified caller, the request's fields, and the helpers loaded by
 * api/xp-event.ts (which still loads them lazily, as before the split).
 */
export interface XpEventContext {
  req: any;
  res: any;
  db: ReturnType<typeof Admin.getAdminDb>;
  FieldValue: typeof FieldValue;
  today: string;
  callerUid: string;
  authResult: Awaited<ReturnType<typeof Admin.verifyAuth>>;
  type: string;
  projectId: any;
  writingId: any;
  targetType: any;
  targetId: any;
  commentId: any;
  getVerifiedGitHubId: typeof Admin.getVerifiedGitHubId;
  isAdminCaller: typeof Admin.isAdminCaller;
  XP_VALUES: typeof XpRules.XP_VALUES;
  XP_LIMITS: typeof XpRules.XP_LIMITS;
  hasRewardableOnboarding: typeof XpRules.hasRewardableOnboarding;
  readXpGrantState: typeof Ledger.readXpGrantState;
  applyXpGrantInTransaction: typeof Ledger.applyXpGrantInTransaction;
  XpTransactionAccumulator: typeof Ledger.XpTransactionAccumulator;
  fetchServerGitHubBundle: typeof GitHubServer.fetchServerGitHubBundle;
}
