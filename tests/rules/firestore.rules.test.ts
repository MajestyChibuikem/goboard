import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  collectionGroup,
  getDocs,
  query,
  where,
  serverTimestamp,
  increment,
  arrayUnion,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';

// Runs against the Firestore emulator: `npm run test:rules`

let env: RulesTestEnvironment;

const ALICE = 'alice';
const BOB = 'bob';
const ADMIN = 'admin-user';

const basePublicProfile = (uid: string, extra: Record<string, unknown> = {}) => ({
  uid,
  displayName: 'Student',
  photoURL: null,
  xp: 120,
  seasonXp: 120,
  streakDays: 2,
  lastLoginDate: '2026-12-01',
  commentXpToday: 0,
  lastCommentXpDate: '',
  isAdmin: false,
  hasEditedDisplayName: false,
  goCoins: 0,
  totalGoCoinsEarned: 0,
  verificationStatus: 'none',
  bannerPreset: 'gradient-blue',
  bannerUrl: null,
  bannerCustomGradient: null,
  bio: '',
  department: 'Computer Science',
  academicLevel: '200 Level',
  accentColor: '#1e3a8a',
  githubProfile: null,
  githubUsernameLower: null,
  interests: [],
  completedQuests: ['quest_1_baby_steps'],
  xpLedgerIds: ['onboarding_alice'],
  onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
  ...extra,
});

const as = (uid: string, email = `${uid}@example.com`) =>
  env.authenticatedContext(uid, { email }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-goboard',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', ALICE), basePublicProfile(ALICE));
    await setDoc(doc(db, 'users', BOB), basePublicProfile(BOB));
    await setDoc(doc(db, 'users', ADMIN), basePublicProfile(ADMIN, { isAdmin: true }));
    await setDoc(doc(db, 'users', ALICE, 'private', 'details'), {
      email: 'alice@example.com',
      bankDetails: { bankName: 'Bank', accountNumber: '0123456789', accountName: 'Alice' },
      studentIdCardUrl: 'https://res.cloudinary.com/x/id.jpg',
    });
    await setDoc(doc(db, 'xpLedger', 'onboarding_alice'), { userId: ALICE, amount: 25, reason: 'ONBOARDING_COMPLETE' });
    await setDoc(doc(db, 'projects', 'p1'), {
      authorUid: BOB,
      title: 'Bob project',
      approvalStatus: 'approved',
      likes: 0,
      comments: [],
      updates: [],
      xpMilestonesAwarded: [],
    });
  });
});

describe('public profile', () => {
  it('is readable by anyone (public fields only)', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'users', ALICE)));
  });

  it('owner can edit allowed fields', async () => {
    await assertSucceeds(updateDoc(doc(as(ALICE), 'users', ALICE), { bio: 'Hello', accentColor: '#000000' }));
  });
});

describe('XP and progress fields are server-only', () => {
  const forbiddenOwnerWrites: Record<string, unknown>[] = [
    { xp: 9999, seasonXp: 9999 },
    { xp: increment(50), seasonXp: increment(50) },
    { completedQuests: arrayUnion('quest_2_shell_basics') },
    { xpLedgerIds: [] },
    { streakDays: 99 },
    { lastLoginDate: '2030-01-01' },
    { lastRewardedCodingDate: '2020-01-01' },
    { onboardingCompletedAt: null },
    { githubVerifiedId: '12345' },
    { goCoins: 500 },
    { isAdmin: true },
    { joinedAt: '2020-01-01' },
    { email: 'leak@example.com' },
    { bankDetails: { bankName: 'x', accountNumber: '1', accountName: 'y' } },
  ];

  for (const update of forbiddenOwnerWrites) {
    it(`owner cannot write ${Object.keys(update).join(', ')}`, async () => {
      await assertFails(updateDoc(doc(as(ALICE), 'users', ALICE), update));
    });
  }

  it('another user cannot add XP to someone else (old cross-user rule removed)', async () => {
    await assertFails(updateDoc(doc(as(BOB), 'users', ALICE), { xp: 150, seasonXp: 150 }));
  });

  it('another user cannot edit someone else at all', async () => {
    await assertFails(updateDoc(doc(as(BOB), 'users', ALICE), { bio: 'pwned' }));
  });

  it('admin can still edit XP', async () => {
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'users', ALICE), { xp: 200, seasonXp: 200 }));
  });
});

describe('display name', () => {
  it('can be edited exactly once after onboarding', async () => {
    const db = as(ALICE);
    await assertSucceeds(
      updateDoc(doc(db, 'users', ALICE), { displayName: 'Alice A', hasEditedDisplayName: true })
    );
    await assertFails(updateDoc(doc(db, 'users', ALICE), { displayName: 'Alice B' }));
  });

  it('cannot be changed without flipping the one-time flag', async () => {
    await assertFails(updateDoc(doc(as(ALICE), 'users', ALICE), { displayName: 'Sneaky' }));
  });
});

describe('student verification status', () => {
  it('owner can move to pending but not self-verify', async () => {
    const db = as(ALICE);
    await assertSucceeds(updateDoc(doc(db, 'users', ALICE), { verificationStatus: 'pending' }));
    await assertFails(updateDoc(doc(db, 'users', ALICE), { verificationStatus: 'verified' }));
  });
});

describe('profile creation', () => {
  const fresh = (uid: string, extra: Record<string, unknown> = {}) => {
    const { completedQuests, xpLedgerIds, onboardingCompletedAt, ...rest } = basePublicProfile(uid, {
      xp: 0,
      seasonXp: 0,
      streakDays: 0,
      lastLoginDate: '',
      department: '',
      academicLevel: '',
    });
    return { ...rest, joinedAt: serverTimestamp(), ...extra };
  };

  it('allows a clean new profile', async () => {
    await assertSucceeds(setDoc(doc(as('newbie'), 'users', 'newbie'), fresh('newbie')));
  });

  it('rejects starting with XP, admin, quests or email on the public doc', async () => {
    const db = as('newbie');
    await assertFails(setDoc(doc(db, 'users', 'newbie'), fresh('newbie', { xp: 500, seasonXp: 500 })));
    await assertFails(setDoc(doc(db, 'users', 'newbie'), fresh('newbie', { isAdmin: true })));
    await assertFails(setDoc(doc(db, 'users', 'newbie'), fresh('newbie', { completedQuests: ['quest_1_baby_steps'] })));
    await assertFails(setDoc(doc(db, 'users', 'newbie'), fresh('newbie', { email: 'newbie@example.com' })));
  });

  it('rejects creating someone else profile', async () => {
    await assertFails(setDoc(doc(as(BOB), 'users', 'newbie'), fresh('newbie')));
  });
});

describe('private details', () => {
  const privateRef = (db: ReturnType<typeof as>, uid = ALICE) => doc(db, 'users', uid, 'private', 'details');

  it('cannot be read by anonymous users or other students', async () => {
    await assertFails(getDoc(privateRef(anon())));
    await assertFails(getDoc(privateRef(as(BOB))));
  });

  it('can be read by the owner and admins', async () => {
    await assertSucceeds(getDoc(privateRef(as(ALICE))));
    await assertSucceeds(getDoc(privateRef(as(ADMIN))));
  });

  it('admins can list all private details (payday and verification queues)', async () => {
    await assertSucceeds(getDocs(collectionGroup(as(ADMIN), 'private')));
    await assertFails(getDocs(collectionGroup(as(BOB), 'private')));
  });

  it('owner can save bank details and an ID card link', async () => {
    await assertSucceeds(
      setDoc(
        privateRef(as(ALICE)),
        {
          bankDetails: { bankName: 'New Bank', accountNumber: '1111111111', accountName: 'Alice' },
          studentIdCardUrl: 'https://res.cloudinary.com/x/new.jpg',
          verificationRejectionReason: null,
        },
        { merge: true }
      )
    );
  });

  it('owner cannot set someone else email or a rejection reason', async () => {
    await assertFails(setDoc(privateRef(as(ALICE)), { email: 'someone-else@example.com' }, { merge: true }));
    await assertFails(setDoc(privateRef(as(ALICE)), { verificationRejectionReason: 'I approve myself' }, { merge: true }));
  });

  it('owner can create their own private doc with their own email', async () => {
    await assertSucceeds(setDoc(privateRef(as(BOB), BOB), { email: 'bob@example.com' }, { merge: true }));
  });

  it('other students cannot write it', async () => {
    await assertFails(setDoc(privateRef(as(BOB)), { bankDetails: { bankName: 'x' } }, { merge: true }));
  });

  it('only the details doc id is writable by the owner', async () => {
    await assertFails(setDoc(doc(as(ALICE), 'users', ALICE, 'private', 'other'), { email: 'alice@example.com' }));
  });
});

describe('XP ledger', () => {
  it('clients cannot create or forge ledger entries', async () => {
    await assertFails(
      setDoc(doc(as(ALICE), 'xpLedger', 'github_connect_alice'), {
        userId: ALICE,
        amount: 15,
        reason: 'GITHUB_CONNECT',
      })
    );
    // Old hole: pre-creating another user's ledger id to block their XP
    await assertFails(
      setDoc(doc(as(ALICE), 'xpLedger', 'github_connect_bob'), { userId: BOB, amount: 1, reason: 'x' })
    );
  });

  it('clients cannot write daily XP totals', async () => {
    await assertFails(setDoc(doc(as(ALICE), 'xpDaily', 'alice_2026-12-08'), { userId: ALICE, total: 0 }));
  });

  it('users can read their own ledger entries but not others', async () => {
    await assertSucceeds(getDoc(doc(as(ALICE), 'xpLedger', 'onboarding_alice')));
    await assertFails(getDoc(doc(as(BOB), 'xpLedger', 'onboarding_alice')));
  });

  it('ledger entries cannot be deleted', async () => {
    await assertFails(deleteDoc(doc(as(ALICE), 'xpLedger', 'onboarding_alice')));
  });
});

describe('project votes', () => {
  it('voters cannot touch xpMilestonesAwarded (server-only)', async () => {
    const db = as(ALICE);
    await assertFails(
      updateDoc(doc(db, 'projects', 'p1'), { likes: 1, xpMilestonesAwarded: [10, 50] })
    );
  });
});

describe('project rejection and resubmit', () => {
  const seedRejected = async (extra: Record<string, unknown> = {}) => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'projects', 'p2'), {
        authorUid: ALICE,
        title: 'Alice project',
        approvalStatus: 'rejected',
        rejectionReason: 'Repo is private.',
        rejectionCode: 'repo_unreachable',
        likes: 0,
        comments: [],
        updates: [],
        ...extra,
      });
    });
  };

  it('author can resubmit a rejected project', async () => {
    await seedRejected();
    await assertSucceeds(
      updateDoc(doc(as(ALICE), 'projects', 'p2'), {
        approvalStatus: 'pending',
        resubmittedAt: new Date().toISOString(),
      })
    );
  });

  it('author cannot self-approve', async () => {
    await seedRejected();
    await assertFails(
      updateDoc(doc(as(ALICE), 'projects', 'p2'), { approvalStatus: 'approved' })
    );
  });

  it('author cannot erase the rejection reason', async () => {
    await seedRejected();
    await assertFails(
      updateDoc(doc(as(ALICE), 'projects', 'p2'), { rejectionReason: '' })
    );
  });

  it('suspended projects cannot be resubmitted', async () => {
    await seedRejected({ isSuspended: true });
    await assertFails(
      updateDoc(doc(as(ALICE), 'projects', 'p2'), {
        approvalStatus: 'pending',
        resubmittedAt: new Date().toISOString(),
      })
    );
  });

  it('other users cannot resubmit someone else\'s project', async () => {
    await seedRejected();
    await assertFails(
      updateDoc(doc(as(BOB), 'projects', 'p2'), {
        approvalStatus: 'pending',
        resubmittedAt: new Date().toISOString(),
      })
    );
  });

  it('approved projects cannot be flipped to pending by the author', async () => {
    await assertFails(
      updateDoc(doc(as(BOB), 'projects', 'p1'), {
        approvalStatus: 'pending',
        resubmittedAt: new Date().toISOString(),
      })
    );
  });
});

describe('handles', () => {
  it('anyone can look up a handle', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'handles', 'alice'), { uid: ALICE });
    });
    await assertSucceeds(getDoc(doc(anon(), 'handles', 'alice')));
  });

  it('clients cannot create or take over handles', async () => {
    await assertFails(setDoc(doc(as(ALICE), 'handles', 'alice'), { uid: ALICE }));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'handles', 'bob'), { uid: BOB });
    });
    await assertFails(updateDoc(doc(as(ALICE), 'handles', 'bob'), { uid: ALICE }));
    await assertFails(deleteDoc(doc(as(BOB), 'handles', 'bob')));
  });

  it('owners cannot set their own handle fields directly', async () => {
    await assertFails(updateDoc(doc(as(ALICE), 'users', ALICE), { handle: 'alice' }));
    await assertFails(updateDoc(doc(as(ALICE), 'users', ALICE), { handleLocked: false }));
  });
});

describe('academic level and badges', () => {
  it('accepts canonical levels and rejects free text', async () => {
    await assertSucceeds(updateDoc(doc(as(ALICE), 'users', ALICE), { academicLevel: '300 Level' }));
    await assertFails(updateDoc(doc(as(ALICE), 'users', ALICE), { academicLevel: '300L' }));
    await assertFails(updateDoc(doc(as(ALICE), 'users', ALICE), { academicLevel: 'Year 3' }));
  });

  it('a legacy level does not block other edits', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'users', ALICE), { academicLevel: '100L' });
    });
    await assertSucceeds(updateDoc(doc(as(ALICE), 'users', ALICE), { bio: 'Hello' }));
  });

  it('owners cannot award themselves badges', async () => {
    await assertFails(
      updateDoc(doc(as(ALICE), 'users', ALICE), { badges: [{ id: 'pioneer', awardedAt: '2026-12-08' }] })
    );
  });

  it('pioneers are public and server-written', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'pioneers', '100_level')));
    await assertFails(setDoc(doc(as(ALICE), 'pioneers', '100_level'), { uid: ALICE }));
  });
});

// ── Campaigns ──

const DAY = 24 * 60 * 60 * 1000;
const campaignDoc = (over: Record<string, unknown> = {}) => ({
  slug: 'break-build',
  season: 1,
  title: 'Break Build',
  tagline: 'Build something over the break',
  briefMarkdown: '## Brief',
  rubric: [{ label: 'UX', points: 100 }],
  rewards: [],
  minXp: 100,
  teamMode: 'solo_or_duo',
  linkLabel: 'Demo link',
  minReadmeWords: 80,
  status: 'open',
  opensAt: Timestamp.fromMillis(Date.now() - DAY),
  closesAt: Timestamp.fromMillis(Date.now() + 7 * DAY),
  judgingEndsAt: Timestamp.fromMillis(Date.now() + 14 * DAY),
  ...over,
});

const entry = (uid: string, over: Record<string, unknown> = {}) => ({
  campaignId: 'break-build',
  authorUid: uid,
  displayName: 'Student',
  teamSize: 'solo',
  repoUrl: 'https://github.com/a/b',
  figmaUrl: 'https://example.com',
  pitchSummary: 'A pitch that is long enough to count.',
  screenshots: [],
  likes: 0,
  votedUserIds: [],
  status: 'pending',
  createdAt: serverTimestamp(),
  ...over,
});

async function seedCampaign(over: Record<string, unknown> = {}) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'campaigns', 'break-build'), campaignDoc(over));
  });
}

describe('admin claim', () => {
  // A user whose login token carries admin: true, with no isAdmin on their user doc
  const claimAdmin = () => env.authenticatedContext('claim-admin', { email: 'claim-admin@example.com', admin: true }).firestore();
  const fakeClaim = () => env.authenticatedContext(ALICE, { email: `${ALICE}@example.com`, admin: 'true' }).firestore();

  it('the admin claim alone grants admin access', async () => {
    await assertSucceeds(setDoc(doc(claimAdmin(), 'campaigns', 'break-build'), campaignDoc()));
    await assertSucceeds(updateDoc(doc(claimAdmin(), 'users', ALICE), { xp: 200, seasonXp: 200 }));
  });

  it('a claim that is not exactly true does not', async () => {
    await assertFails(setDoc(doc(fakeClaim(), 'campaigns', 'break-build'), campaignDoc()));
  });

  it('isAdmin on the user document still works without the claim', async () => {
    await assertSucceeds(setDoc(doc(as(ADMIN), 'campaigns', 'break-build'), campaignDoc()));
  });
});

describe('campaigns', () => {
  it('students see published campaigns but not drafts', async () => {
    await seedCampaign();
    await assertSucceeds(getDoc(doc(anon(), 'campaigns', 'break-build')));
    await seedCampaign({ status: 'draft' });
    await assertFails(getDoc(doc(as(ALICE), 'campaigns', 'break-build')));
    await assertSucceeds(getDoc(doc(as(ADMIN), 'campaigns', 'break-build')));
  });

  it('only admins write campaigns, and published ones need dates', async () => {
    await assertFails(setDoc(doc(as(ALICE), 'campaigns', 'break-build'), campaignDoc()));
    await assertSucceeds(setDoc(doc(as(ADMIN), 'campaigns', 'break-build'), campaignDoc()));
    await assertSucceeds(
      setDoc(doc(as(ADMIN), 'campaigns', 'draft-one'), campaignDoc({ slug: 'draft-one', status: 'draft', opensAt: null, closesAt: null, judgingEndsAt: null }))
    );
    await assertFails(
      setDoc(doc(as(ADMIN), 'campaigns', 'bad-dates'), campaignDoc({ slug: 'bad-dates', opensAt: null }))
    );
    await assertFails(
      setDoc(
        doc(as(ADMIN), 'campaigns', 'backwards'),
        campaignDoc({ slug: 'backwards', closesAt: Timestamp.fromMillis(Date.now() - 2 * DAY) })
      )
    );
  });

  it('accepts entries only while the campaign is open', async () => {
    await seedCampaign();
    await assertSucceeds(setDoc(doc(as(ALICE), 'campaignSubmissions', 's1'), entry(ALICE)));

    await seedCampaign({ opensAt: Timestamp.fromMillis(Date.now() - 2 * DAY), closesAt: Timestamp.fromMillis(Date.now() - 1000) });
    await assertFails(setDoc(doc(as(BOB), 'campaignSubmissions', 's2'), entry(BOB)));

    await seedCampaign({ status: 'judging' });
    await assertFails(setDoc(doc(as(BOB), 'campaignSubmissions', 's3'), entry(BOB)));
  });

  it('enforces the campaign XP and team rules', async () => {
    await seedCampaign({ minXp: 500 });
    await assertFails(setDoc(doc(as(ALICE), 'campaignSubmissions', 's1'), entry(ALICE)));

    await seedCampaign({ teamMode: 'solo' });
    await assertFails(setDoc(doc(as(ALICE), 'campaignSubmissions', 's2'), entry(ALICE, { teamSize: 'duo' })));
    await assertSucceeds(setDoc(doc(as(ALICE), 'campaignSubmissions', 's3'), entry(ALICE)));
  });

  // Alice and Bob, with the roles every team needs
  const people = {
    memberUids: [ALICE, BOB],
    memberRoles: { [ALICE]: 'designer', [BOB]: 'frontend' },
    memberNames: { [ALICE]: '@alice', [BOB]: '@bob' },
  };
  const teamEntry = (over: Record<string, unknown> = {}) => entry(ALICE, { teamSize: 'team', teamId: 'team1', ...people, ...over });
  const TEAM = {
    teamMode: 'team', minTeamSize: 2, maxTeamSize: 3, needsAppUrl: false, maxChanges: 0, allowForks: false,
    teamsLockAt: Timestamp.fromMillis(Date.now() - 1000),
  };
  /** The team as the server stores it. */
  const seedTeam = (over: Record<string, unknown> = {}) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'campaignTeams', 'team1'), { campaignId: 'break-build', ...people, invitedUids: [], inviteRoles: {}, inviteNames: {}, declinedUids: [], ...over });
    });

  it('checks team settings when a campaign is saved', async () => {
    const save = (over: Record<string, unknown>) => setDoc(doc(as(ADMIN), 'campaigns', 'break-build'), campaignDoc({ ...TEAM, ...over }));
    await assertSucceeds(save({}));
    await assertFails(save({ minTeamSize: 1 }));
    await assertFails(save({ minTeamSize: 4, maxTeamSize: 3 }));
    await assertFails(save({ maxTeamSize: 6 }));
    await assertFails(save({ maxChanges: 31 }));
    await assertFails(save({ teamsLockAt: null }));
    await assertFails(save({ teamsLockAt: Timestamp.fromMillis(Date.now() + 8 * DAY) }));
    await assertSucceeds(save({ status: 'draft', teamsLockAt: null }));
    const qualifier = { hasQualifier: true, qualifierTasks: { everyone: 'a', designer: 'b', frontend: 'c' }, qualifierClosesAt: Timestamp.fromMillis(TEAM.teamsLockAt.toMillis() - 1000) };
    await assertSucceeds(save(qualifier));
    await assertFails(save({ ...qualifier, qualifierClosesAt: null }));
    await assertFails(save({ ...qualifier, qualifierClosesAt: Timestamp.fromMillis(Date.now() + DAY) }));
    await assertFails(save({ ...qualifier, qualifierTasks: { everyone: 'x'.repeat(5001) } }));
    await assertFails(save({ ...qualifier, qualifierTasks: { someone: 'x' } }));
    await assertSucceeds(save({ ...qualifier, status: 'draft', qualifierClosesAt: null }));
  });

  it('team entries have to match the team the server stored', async () => {
    await seedCampaign(TEAM);
    const enter = (id: string, data: Record<string, unknown>) => setDoc(doc(as(ALICE), 'campaignSubmissions', id), data);
    await assertFails(enter('t0', teamEntry()));
    await seedTeam();
    await assertSucceeds(enter('t1', teamEntry()));
    await assertFails(enter('t2', entry(ALICE)));
    await assertFails(enter('t3', teamEntry({ memberUids: [ALICE, BOB, 'carol'] })));
    await assertFails(enter('t4', teamEntry({ memberRoles: { [ALICE]: 'frontend', [BOB]: 'designer' } })));
    await assertFails(enter('t5', teamEntry({ memberNames: { [ALICE]: '@alice', [BOB]: '@someone_else' } })));
    await assertFails(setDoc(doc(as('carol'), 'campaignSubmissions', 't6'), { ...teamEntry(), authorUid: 'carol' }));
  });

  it('a team can enter only once teams are locked, and only when it is complete', async () => {
    const enter = (id: string, data = teamEntry()) => setDoc(doc(as(ALICE), 'campaignSubmissions', id), data);
    await seedTeam();
    await seedCampaign({ ...TEAM, teamsLockAt: Timestamp.fromMillis(Date.now() + DAY) });
    await assertFails(enter('l1'));
    await seedCampaign(TEAM);
    // Bob was invited but never accepted.
    const alone = { memberUids: [ALICE], memberRoles: { [ALICE]: 'designer' }, memberNames: { [ALICE]: '@alice' } };
    await seedTeam({ ...alone, invitedUids: [BOB] });
    await assertFails(enter('l2'));
    await assertFails(enter('l3', teamEntry(alone)));
    const noDeveloper = { memberRoles: { [ALICE]: 'designer', [BOB]: 'other' } };
    await seedTeam(noDeveloper);
    await assertFails(enter('l4', teamEntry(noDeveloper)));
    await seedTeam({ campaignId: 'another-campaign' });
    await assertFails(enter('l5'));
  });

  it('nobody can pass their own qualifier or read someone else\'s', async () => {
    const id = `break-build__${ALICE}`;
    const mine = { uid: ALICE, campaignId: 'break-build', role: 'designer', status: 'pending', links: {} };
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'campaignQualifiers', id), mine);
    });
    await assertSucceeds(getDocs(query(collection(as(ALICE), 'campaignQualifiers'), where('uid', '==', ALICE))));
    await assertSucceeds(getDocs(query(collection(as(ADMIN), 'campaignQualifiers'), where('campaignId', '==', 'break-build'))));
    await assertFails(getDoc(doc(as(BOB), 'campaignQualifiers', id)));
    await assertFails(getDoc(doc(anon(), 'campaignQualifiers', id)));
    await assertFails(updateDoc(doc(as(ALICE), 'campaignQualifiers', id), { status: 'passed' }));
    await assertFails(setDoc(doc(as(BOB), 'campaignQualifiers', `break-build__${BOB}`), { ...mine, uid: BOB, status: 'passed' }));
    await assertFails(deleteDoc(doc(as(ALICE), 'campaignQualifiers', id)));
    await assertSucceeds(deleteDoc(doc(as(ADMIN), 'campaignQualifiers', id)));
  });

  it('only admins can read scores, even after the campaign ends, and nobody writes them', async () => {
    const id = `t1__${ADMIN}`;
    const given = { campaignId: 'break-build', submissionId: 't1', judgeUid: ADMIN, points: [10], comment: 'Good' };
    await seedCampaign({ ...TEAM, status: 'closed' });
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'campaignSubmissions', 't1'), { ...teamEntry(), status: 'approved', createdAt: 'x' });
      await setDoc(doc(ctx.firestore(), 'campaignScores', id), given);
    });
    await assertSucceeds(getDocs(query(collection(as(ADMIN), 'campaignScores'), where('campaignId', '==', 'break-build'))));
    await assertFails(getDoc(doc(as(ALICE), 'campaignScores', id)));
    await assertFails(getDocs(query(collection(as(ALICE), 'campaignScores'), where('submissionId', '==', 't1'))));
    await assertFails(getDoc(doc(anon(), 'campaignScores', id)));
    await assertFails(setDoc(doc(as(ALICE), 'campaignScores', `t1__${ALICE}`), { ...given, judgeUid: ALICE }));
    await assertFails(updateDoc(doc(as(ADMIN), 'campaignScores', id), { points: [99] }));
    await assertFails(deleteDoc(doc(as(ALICE), 'campaignScores', id)));
    await assertSucceeds(deleteDoc(doc(as(ADMIN), 'campaignScores', id)));
  });

  it('sign-ups and teams are written by the server and seen by the people in them', async () => {
    await seedTeam({ invitedUids: ['carol'] });
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'campaignPlayers', `break-build__${ALICE}`), { uid: ALICE, campaignId: 'break-build', role: 'designer', teamId: 'team1' });
    });
    const teamsWith = (uid: string, field: string) => getDocs(query(collection(as(uid), 'campaignTeams'), where(field, 'array-contains', uid)));
    await assertSucceeds(teamsWith(BOB, 'memberUids'));
    await assertSucceeds(teamsWith('carol', 'invitedUids'));
    await assertFails(getDoc(doc(as('dan'), 'campaignTeams', 'team1')));
    await assertFails(getDoc(doc(anon(), 'campaignTeams', 'team1')));
    await assertSucceeds(getDocs(query(collection(as(ALICE), 'campaignPlayers'), where('uid', '==', ALICE))));
    await assertFails(getDoc(doc(as(BOB), 'campaignPlayers', `break-build__${ALICE}`)));
    for (const name of ['campaignPlayers', 'campaignTeams']) {
      await assertSucceeds(getDocs(query(collection(as(ADMIN), name), where('campaignId', '==', 'break-build'))));
    }
    // Nobody can put themselves, or anyone else, on a team.
    await assertFails(updateDoc(doc(as('carol'), 'campaignTeams', 'team1'), { memberUids: arrayUnion('carol') }));
    await assertFails(setDoc(doc(as(ALICE), 'campaignTeams', 'mine'), { campaignId: 'break-build', ...people }));
    await assertFails(setDoc(doc(as(BOB), 'campaignPlayers', `break-build__${BOB}`), { uid: BOB, campaignId: 'break-build' }));
    // Admins can clear them when they delete a campaign.
    await assertFails(deleteDoc(doc(as(ALICE), 'campaignTeams', 'team1')));
    await assertSucceeds(deleteDoc(doc(as(ADMIN), 'campaignTeams', 'team1')));
  });

  it('other campaigns refuse member lists and hidden partners, which would earn XP on approval', async () => {
    await seedCampaign();
    const enter = (id: string, data: Record<string, unknown>) => setDoc(doc(as(ALICE), 'campaignSubmissions', id), data);
    await assertFails(enter('x1', teamEntry()));
    await assertFails(enter('x2', entry(ALICE, { memberUids: [ALICE, BOB] })));
    await assertFails(enter('x3', entry(ALICE, { partnerUid: BOB })));
    await assertSucceeds(enter('x4', entry(ALICE, { teamSize: 'duo', partnerUid: BOB, partnerUsername: 'bob' })));
  });

  it('asks for the working app and a limited list of changes when the campaign does', async () => {
    await seedCampaign({ ...TEAM, needsAppUrl: true, maxChanges: 2 });
    await seedTeam();
    const pr = (n: number) => `https://github.com/a/b/pull/${n}`;
    const enter = (id: string, data: Record<string, unknown>) => setDoc(doc(as(ALICE), 'campaignSubmissions', id), teamEntry(data));
    await assertSucceeds(enter('c1', { appUrl: 'https://app.example.com', changeUrls: [pr(1), pr(2)] }));
    await assertFails(enter('c2', { changeUrls: [pr(1)] }));
    await assertFails(enter('c3', { appUrl: 'javascript:alert(1)', changeUrls: [pr(1)] }));
    await assertFails(enter('c4', { appUrl: 'https://app.example.com' }));
    await assertFails(enter('c5', { appUrl: 'https://app.example.com', changeUrls: [pr(1), pr(2), pr(3)] }));
  });

  it('team members can see their pending entry but not vote for it', async () => {
    await seedCampaign(TEAM);
    const seedEntry = (status: string) =>
      env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'campaignSubmissions', 't1'), { ...teamEntry(), status, createdAt: 'x' });
      });
    await seedEntry('pending');
    await assertSucceeds(getDoc(doc(as(BOB), 'campaignSubmissions', 't1')));
    await assertSucceeds(getDocs(query(collection(as(BOB), 'campaignSubmissions'), where('memberUids', 'array-contains', BOB))));
    await assertFails(getDoc(doc(as('carol'), 'campaignSubmissions', 't1')));

    await seedEntry('approved');
    await assertFails(updateDoc(doc(as(BOB), 'campaignSubmissions', 't1'), { likes: 1, votedUserIds: arrayUnion(BOB) }));
    await assertSucceeds(updateDoc(doc(as('carol'), 'campaignSubmissions', 't1'), { likes: 1, votedUserIds: arrayUnion('carol') }));
  });

  it('admins can delete draft or archived campaigns, never live ones', async () => {
    await seedCampaign();
    await assertFails(deleteDoc(doc(as(ADMIN), 'campaigns', 'break-build')));
    await seedCampaign({ status: 'archived' });
    await assertFails(deleteDoc(doc(as(ALICE), 'campaigns', 'break-build')));
    await assertSucceeds(deleteDoc(doc(as(ADMIN), 'campaigns', 'break-build')));
    await seedCampaign({ status: 'draft' });
    await assertSucceeds(deleteDoc(doc(as(ADMIN), 'campaigns', 'break-build')));
  });

  it('rejects entries for campaigns that do not exist', async () => {
    await assertFails(setDoc(doc(as(ALICE), 'campaignSubmissions', 's1'), entry(ALICE, { campaignId: 'missing' })));
  });

  it('locks voting once entries close', async () => {
    await seedCampaign();
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'campaignSubmissions', 's1'), { ...entry(BOB), status: 'approved', createdAt: 'x' });
    });
    await assertSucceeds(
      updateDoc(doc(as(ALICE), 'campaignSubmissions', 's1'), { likes: 1, votedUserIds: arrayUnion(ALICE) })
    );

    await seedCampaign({ status: 'judging' });
    await assertFails(
      updateDoc(doc(as('carol'), 'campaignSubmissions', 's1'), { likes: 2, votedUserIds: arrayUnion('carol') })
    );
  });
});

describe('visit analytics', () => {
  it('daily totals are public and server-written; sessions are private', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'analyticsDaily', '2026-12-08')));
    await assertFails(setDoc(doc(as(ALICE), 'analyticsDaily', '2026-12-08'), { visits: 999 }));
    await assertFails(getDoc(doc(anon(), 'analyticsSessions', '2026-12-08_abc')));
    await assertFails(setDoc(doc(as(ALICE), 'analyticsSessions', '2026-12-08_abc'), { count: 0 }));
  });
});

describe('collaboration requests', () => {
  const req = (from: string) => ({
    type: 'collab_request',
    userId: BOB,
    triggerUid: from,
    triggerDisplayName: 'Student',
    projectId: 'p1',
    projectTitle: 'Bob project',
    message: 'wants to collaborate',
    previewText: '',
    viewedAt: null,
    link: { type: 'user', id: from },
    createdAt: '2026-12-08T00:00:00.000Z',
    expiresAt: '2026-12-15T00:00:00.000Z',
  });

  it('one request per student per project', async () => {
    const ref = doc(as(ALICE), 'users', BOB, 'notifications', `collab_p1_${ALICE}`);
    await assertSucceeds(setDoc(ref, req(ALICE)));
    await assertFails(setDoc(ref, { ...req(ALICE), message: 'again' }));
  });

  it("can't be sent in someone else's name", async () => {
    await assertFails(setDoc(doc(as(ALICE), 'users', BOB, 'notifications', 'collab_p1_carol'), req('carol')));
  });
});

describe('favourites (also the project watcher list)', () => {
  const fav = (projectId: string) => ({ addedAt: serverTimestamp(), projectId });

  it('owners add and remove their own favourites', async () => {
    const ref = doc(as(ALICE), 'users', ALICE, 'favorites', 'p1');
    await assertSucceeds(setDoc(ref, fav('p1')));
    await assertSucceeds(deleteDoc(ref));
  });

  it("can't favourite for someone else", async () => {
    await assertFails(setDoc(doc(as(ALICE), 'users', BOB, 'favorites', 'p1'), fav('p1')));
  });

  it('projectId must match the favourite and no other fields are allowed', async () => {
    await assertFails(setDoc(doc(as(ALICE), 'users', ALICE, 'favorites', 'p1'), fav('p2')));
    await assertFails(setDoc(doc(as(ALICE), 'users', ALICE, 'favorites', 'p1'), { ...fav('p1'), note: 'x' }));
  });

  it('older favourites can have projectId added', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', ALICE, 'favorites', 'p1'), { addedAt: Timestamp.now() });
    });
    await assertSucceeds(updateDoc(doc(as(ALICE), 'users', ALICE, 'favorites', 'p1'), { projectId: 'p1' }));
  });

  it('signed-in users can find who watches a project; signed-out visitors cannot', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', ALICE, 'favorites', 'p1'), { addedAt: Timestamp.now(), projectId: 'p1' });
    });
    await assertSucceeds(getDocs(query(collectionGroup(as(BOB), 'favorites'), where('projectId', '==', 'p1'))));
    await assertSucceeds(getDoc(doc(as(BOB), 'users', ALICE, 'favorites', 'p1')));
    await assertFails(getDocs(query(collectionGroup(anon(), 'favorites'), where('projectId', '==', 'p1'))));
  });

  it('watchers can be notified by the person posting the update', async () => {
    const note = {
      type: 'project_update',
      userId: ALICE,
      triggerUid: BOB,
      triggerDisplayName: 'Bob',
      projectId: 'p1',
      projectTitle: 'Bob project',
      message: 'Bob project posted an update',
      previewText: '',
      viewedAt: null,
      link: { type: 'project', id: 'p1' },
      createdAt: '2026-12-11T00:00:00.000Z',
      expiresAt: '2026-12-18T00:00:00.000Z',
    };
    await assertSucceeds(setDoc(doc(as(BOB), 'users', ALICE, 'notifications', 'n1'), note));
    await assertFails(setDoc(doc(as(BOB), 'users', ALICE, 'notifications', 'n2'), { ...note, triggerUid: 'carol' }));
  });
});

describe('Discord thread records', () => {
  it('are server-only', async () => {
    await assertFails(getDoc(doc(as(ALICE), 'discordThreads', 'p1')));
    await assertFails(setDoc(doc(as(ALICE), 'discordThreads', 'p1'), { threadId: 'x' }));
  });

  it('commit summary state is server-only too', async () => {
    await assertFails(getDoc(doc(as(ALICE), 'commitDigests', 'p1')));
    await assertFails(setDoc(doc(as(ALICE), 'commitDigests', 'p1'), { lastCheckedAt: '2026-01-01' }));
  });
});

describe('self-votes', () => {
  const seedOwned = async () =>
    env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'projects', 'p-alice'), {
        authorUid: ALICE,
        title: 'Alice project',
        approvalStatus: 'approved',
        likes: 0,
        comments: [],
        updates: [],
        xpMilestonesAwarded: [],
      });
      await setDoc(doc(db, 'writings', 'w-alice'), {
        authorUid: ALICE,
        title: 'Alice story',
        body: 'text',
        genre: 'poem',
        displayName: 'Alice',
        likes: 0,
        comments: [],
        approvalStatus: 'approved',
        datePosted: '2026-01-01T00:00:00.000Z',
      });
    });

  it('an author cannot upvote their own project', async () => {
    await seedOwned();
    await assertFails(
      setDoc(doc(as(ALICE), 'votes', `${ALICE}_p-alice`), {
        userId: ALICE,
        projectId: 'p-alice',
        createdAt: serverTimestamp(),
      })
    );
  });

  it('another user can still vote on that project', async () => {
    await seedOwned();
    await assertSucceeds(
      setDoc(doc(as(BOB), 'votes', `${BOB}_p-alice`), {
        userId: BOB,
        projectId: 'p-alice',
        createdAt: serverTimestamp(),
      })
    );
  });

  it('the paired like increment is rejected in the same batch for the author', async () => {
    await seedOwned();
    const db = as(ALICE);
    const batch = writeBatch(db);
    batch.set(doc(db, 'votes', `${ALICE}_p-alice`), {
      userId: ALICE,
      projectId: 'p-alice',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', 'p-alice'), { likes: 1 });
    await assertFails(batch.commit());
  });

  it('an author cannot upvote their own writing', async () => {
    await seedOwned();
    await assertFails(
      setDoc(doc(as(ALICE), 'litVotes', `${ALICE}_w-alice`), {
        userId: ALICE,
        writingId: 'w-alice',
        createdAt: serverTimestamp(),
      })
    );
  });

  it('another user can vote on that writing', async () => {
    await seedOwned();
    await assertSucceeds(
      setDoc(doc(as(BOB), 'litVotes', `${BOB}_w-alice`), {
        userId: BOB,
        writingId: 'w-alice',
        createdAt: serverTimestamp(),
      })
    );
  });
});

describe('old AI insights (projectInsights, retired)', () => {
  const insight = { review: 'A clear pipeline.', impact: 'Students wait less.', suggestion: 'Cache the timetable.' };

  it('nobody can read or write them any more', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'projectInsights', 'p1'), insight);
    });
    await assertFails(getDoc(doc(anon(), 'projectInsights', 'p1')));
    await assertFails(getDoc(doc(as(ALICE), 'projectInsights', 'p1')));
    await assertFails(setDoc(doc(as(ADMIN), 'projectInsights', 'p2'), insight));
  });
});

describe('"At a glance" summaries (projectGlance)', () => {
  const glance = {
    summary: 'A shuttle tracker for students.',
    builtWith: 'A React app with a Node.js API.',
    highlights: ['Live arrival times'],
    contentHash: 'abc123',
    model: 'openai/gpt-oss-120b',
    provider: 'groq',
    generatedAt: '2026-12-21T09:00:00.000Z',
  };

  const seed = async (project: Record<string, unknown>) => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'projects', 'p1'), { authorUid: ALICE, title: 'Shuttle', ...project });
      await setDoc(doc(ctx.firestore(), 'projectGlance', 'p1'), glance);
    });
  };

  it('anyone can read the summary of a public project', async () => {
    await seed({ approvalStatus: 'approved' });
    await assertSucceeds(getDoc(doc(anon(), 'projectGlance', 'p1')));
    await assertSucceeds(getDoc(doc(as(BOB), 'projectGlance', 'p1')));
  });

  it('before approval or while suspended, only the author and admins can', async () => {
    await seed({ approvalStatus: 'pending' });
    await assertSucceeds(getDoc(doc(as(ALICE), 'projectGlance', 'p1')));
    await assertSucceeds(getDoc(doc(as(ADMIN), 'projectGlance', 'p1')));
    await assertFails(getDoc(doc(as(BOB), 'projectGlance', 'p1')));
    await assertFails(getDoc(doc(anon(), 'projectGlance', 'p1')));

    await seed({ approvalStatus: 'approved', isSuspended: true });
    await assertFails(getDoc(doc(as(BOB), 'projectGlance', 'p1')));
    await assertSucceeds(getDoc(doc(as(ALICE), 'projectGlance', 'p1')));
  });

  it('nobody writes it from the browser, not even the author or an admin', async () => {
    await seed({ approvalStatus: 'approved' });
    await assertFails(setDoc(doc(as(ALICE), 'projectGlance', 'p2'), glance));
    await assertFails(updateDoc(doc(as(ALICE), 'projectGlance', 'p1'), { summary: 'The best app ever.' }));
    await assertFails(setDoc(doc(as(ADMIN), 'projectGlance', 'p2'), glance));
    await assertFails(deleteDoc(doc(as(ADMIN), 'projectGlance', 'p1')));
  });
});

describe('moderation reports (projectReviews)', () => {
  const report = {
    checks: [{ id: 'repo', level: 'pass', text: 'alice/shuttle is public.' }],
    ai: null,
    suggestion: { decision: 'approve', reasonCodes: [], notes: [] },
    contentHash: 'abc123',
    model: null,
    provider: null,
    generatedAt: '2026-12-20T09:00:00.000Z',
  };

  const seedReport = async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'projectReviews', 'p1'), report);
    });
  };

  it('admins can read one', async () => {
    await seedReport();
    await assertSucceeds(getDoc(doc(as(ADMIN), 'projectReviews', 'p1')));
  });

  it('students, including the author, and signed-out visitors cannot', async () => {
    await seedReport();
    await assertFails(getDoc(doc(as(ALICE), 'projectReviews', 'p1')));
    await assertFails(getDoc(doc(as(BOB), 'projectReviews', 'p1')));
    await assertFails(getDoc(doc(anon(), 'projectReviews', 'p1')));
  });

  it('nobody writes one from the browser, not even an admin', async () => {
    await seedReport();
    await assertFails(setDoc(doc(as(ALICE), 'projectReviews', 'p2'), report));
    await assertFails(setDoc(doc(as(ADMIN), 'projectReviews', 'p2'), report));
    await assertFails(updateDoc(doc(as(ADMIN), 'projectReviews', 'p1'), { 'suggestion.decision': 'reject' }));
    await assertFails(deleteDoc(doc(as(ADMIN), 'projectReviews', 'p1')));
  });
});

describe('student feedback (projectFeedback)', () => {
  const feedback = {
    strengths: 'A clear idea.',
    improvements: ['Explain how to run it.'],
    nextStep: 'Add a README section on setup.',
    contentHash: 'abc123',
    model: 'openai/gpt-oss-120b',
    provider: 'groq',
    generatedAt: '2026-12-20T09:00:00.000Z',
  };

  const seed = async (withProject = true) => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      if (withProject) {
        await setDoc(doc(ctx.firestore(), 'projects', 'p1'), { authorUid: ALICE, title: 'Shuttle', approvalStatus: 'pending' });
      }
      await setDoc(doc(ctx.firestore(), 'projectFeedback', 'p1'), feedback);
    });
  };

  it("the project's author and admins can read it", async () => {
    await seed();
    await assertSucceeds(getDoc(doc(as(ALICE), 'projectFeedback', 'p1')));
    await assertSucceeds(getDoc(doc(as(ADMIN), 'projectFeedback', 'p1')));
  });

  it('other students and signed-out visitors cannot', async () => {
    await seed();
    await assertFails(getDoc(doc(as(BOB), 'projectFeedback', 'p1')));
    await assertFails(getDoc(doc(anon(), 'projectFeedback', 'p1')));
  });

  it('nobody but an admin can read feedback whose project is gone', async () => {
    await seed(false);
    await assertFails(getDoc(doc(as(ALICE), 'projectFeedback', 'p1')));
  });

  it('nobody writes it from the browser, not even the author or an admin', async () => {
    await seed();
    await assertFails(setDoc(doc(as(ALICE), 'projectFeedback', 'p2'), feedback));
    await assertFails(updateDoc(doc(as(ALICE), 'projectFeedback', 'p1'), { strengths: 'Perfect.' }));
    await assertFails(setDoc(doc(as(ADMIN), 'projectFeedback', 'p2'), feedback));
    await assertFails(deleteDoc(doc(as(ADMIN), 'projectFeedback', 'p1')));
  });
});

describe('project summary', () => {
  const newProject = (extra: Record<string, unknown> = {}) => ({
    authorUid: ALICE,
    title: 'Shuttle Tracker',
    approvalStatus: 'pending',
    likes: 0,
    comments: [],
    updates: [],
    ...extra,
  });

  it('an author can submit a project with a summary', async () => {
    await assertSucceeds(
      setDoc(doc(as(ALICE), 'projects', 'with-summary'), newProject({ summary: 'Tracks campus shuttles in real time.' }))
    );
  });

  it('a summary has to be text of a reasonable length', async () => {
    await assertFails(setDoc(doc(as(ALICE), 'projects', 'too-long'), newProject({ summary: 'x'.repeat(2001) })));
    await assertFails(setDoc(doc(as(ALICE), 'projects', 'not-text'), newProject({ summary: 42 })));
  });

  it('an author can rewrite or clear the summary later; nobody else can', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'projects', 'summary-edit'), newProject({ approvalStatus: 'approved' }));
    });
    const db = as(ALICE);
    await assertSucceeds(updateDoc(doc(db, 'projects', 'summary-edit'), { summary: 'Rewritten.' }));
    await assertSucceeds(updateDoc(doc(db, 'projects', 'summary-edit'), { summary: '' }));
    await assertFails(updateDoc(doc(db, 'projects', 'summary-edit'), { summary: 'x'.repeat(2001) }));
    await assertFails(updateDoc(doc(as(BOB), 'projects', 'summary-edit'), { summary: 'Not mine.' }));
  });
});
