import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { doc, getDoc, getDocs, collection, query, where } from 'firebase/firestore';
import { dbOf, signInAs, startE2e, stopE2e } from './harness';
import { applyPreset } from '../../shared/campaignPresets';
import { emptyCampaign, type Campaign } from '../../shared/campaigns';
import { rankEntries } from '../../shared/campaignScores';
import type { CampaignRole } from '../../shared/campaignTeams';
import { XP_VALUES } from '../../shared/xpRules';

// A whole campaign season, the way students and admins go through it: qualifier, teams,
// pairing, entries, votes, judging, winner. See harness.ts for what is real and what isn't.
//
// The security rules use the real clock, so instead of waiting, `daysPass` moves the
// campaign's dates back. The steps build on each other, so one failure skips the rest.

const DAY = 86400000;
const ID = 'e2e-season';
const START_XP = 150;

const STUDENTS: Record<string, CampaignRole> = {
  ada: 'designer', // forms a team with chidi
  chidi: 'frontend',
  ngozi: 'designer', // these three are paired by an admin
  emeka: 'frontend',
  tobi: 'frontend',
  kemi: 'designer', // paired too, but never enters in time
  uche: 'frontend',
  zed: 'frontend', // never passes the qualifier
};
// `boss` is an admin by their sign-in token, `judy` by the isAdmin field: both kinds have to work.
const TEAM_A = ['ada', 'chidi'];
const TEAM_B = ['ngozi', 'emeka', 'tobi'];

/** What the security rules answer. The emulator's wording varies, the code doesn't. */
const REFUSED = { code: 'permission-denied' };

let adminDb: import('firebase-admin/firestore').Firestore;

const repoOf = (uid: string) => `https://github.com/${uid}/prayer-app`;
const links = { everyone: 'https://docs.example.com/review', design: 'https://figma.com/file/1', page: 'https://page.example.com', code: 'https://github.com/a/b' };

/** The first value from a live listener that fits. */
function firstValue<T>(
  listen: (callback: (value: T) => void, onError: (err: unknown) => void) => () => void,
  fits: (value: T) => boolean = () => true
): Promise<T> {
  return new Promise((resolve, reject) => {
    let latest: unknown = 'nothing';
    let stop: (() => void) | undefined;
    let done = false;
    const finish = (then: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      // The first value can arrive before `listen` has returned.
      setTimeout(() => stop?.(), 0);
      then();
    };
    const timer = setTimeout(() => finish(() => reject(new Error(`No value fitted. Last one: ${JSON.stringify(latest)}`))), 10000);
    stop = listen(
      (value) => {
        latest = value;
        if (fits(value)) finish(() => resolve(value));
      },
      (err) => finish(() => reject(err))
    );
  });
}

type App = Awaited<ReturnType<typeof signInAs>>;
/** The campaign as this person sees it. `asAdmin` includes drafts and archived ones. */
const campaignOf = async (app: App, asAdmin = false): Promise<Campaign> => {
  const list = await firstValue<Campaign[]>(
    (cb) => app.subscribeToCampaigns(cb, { includeHidden: asAdmin }),
    (all) => all.some((c) => c.id === ID)
  );
  return list.find((c) => c.id === ID)!;
};
const myTeam = async (app: App, uid: string) => {
  const campaign = await campaignOf(app);
  return firstValue<Parameters<Parameters<App['subscribeToMyCampaignTeam']>[2]>[0]>((cb, fail) => app.subscribeToMyCampaignTeam(campaign, uid, cb, fail));
};
const user = async (uid: string) => (await adminDb.collection('users').doc(uid).get()).data()!;
const inbox = async (uid: string) =>
  (await adminDb.collection('users').doc(uid).collection('notifications').get()).docs.map((d) => String(d.get('message')));
const stored = async (name: string) =>
  (await adminDb.collection(name).where('campaignId', '==', ID).get()).docs.map((d) => ({ id: d.id, ...d.data() }) as any);

async function daysPass(days: number) {
  const ref = adminDb.collection('campaigns').doc(ID);
  const now = (await ref.get()).data()!;
  const moved = ['opensAt', 'closesAt', 'judgingEndsAt', 'teamsLockAt', 'qualifierClosesAt'].map((key) => [
    key,
    new Date(now[key].toDate().getTime() - days * DAY),
  ]);
  await ref.update(Object.fromEntries(moved));
}

async function sendQualifier(uid: string) {
  const app = await signInAs(uid);
  await app.campaignTeamAction({ action: 'qualifier_submit', campaignId: ID, role: STUDENTS[uid], links });
}
async function review(uid: string, pass: boolean, feedback = '') {
  const app = await signInAs('boss');
  const list = await firstValue<Array<{ uid: string; submittedAt: string }>>((cb, fail) => app.subscribeToCampaignQualifiers(ID, cb, fail));
  const { submittedAt } = list.find((q) => q.uid === uid)!;
  await app.campaignTeamAction({ action: 'qualifier_review', campaignId: ID, uid, pass, feedback, submittedAt });
}

/** What the entry form does: check the repo, then send the entry with the student's team. */
async function enter(uid: string) {
  const app = await signInAs(uid);
  const campaign = await campaignOf(app);
  const { team } = await myTeam(app, uid);
  await app.validateCampaignRepo(ID, repoOf(uid), 'https://figma.com/file/1');
  return app.submitCampaignDesign({
    campaign,
    authorUid: uid,
    displayName: uid,
    teamSize: 'solo',
    team,
    repoUrl: repoOf(uid),
    figmaUrl: 'https://figma.com/file/1',
    appUrl: 'https://app.example.com',
    changeUrls: [`${repoOf(uid)}/pull/1`, `${repoOf(uid)}/pull/2`],
    pitchSummary: 'We made prayers easier to find and easier to read.',
  });
}

const score = async (judge: string, submissionId: string, points: number[], comment = '') => {
  const app = await signInAs(judge);
  const { rubric } = await campaignOf(app);
  await app.scoreEntry({ submissionId, rubric, points, comment });
};

beforeAll(async () => {
  const profile = (uid: string, xp = START_XP) => ({
    displayName: uid, handle: uid, xp, seasonXp: xp, xpLedgerIds: [], isAdmin: false,
  });
  adminDb = await startE2e(
    [
      { uid: 'boss', claims: { admin: true }, profile: profile('boss') },
      { uid: 'judy', profile: { ...profile('judy'), isAdmin: true } },
      { uid: 'newbie', profile: profile('newbie', 20) },
      ...Object.keys(STUDENTS).map((uid) => ({ uid, profile: profile(uid) })),
    ],
    {
      // Every student's entry repo is a public fork with a long enough README.
      gitHub: (path) =>
        path.endsWith('/readme')
          ? { status: 200, body: { content: Buffer.from('word '.repeat(90)).toString('base64') } }
          : { status: 200, body: { private: false, fork: true, full_name: path.replace('/repos/', ''), html_url: 'https://github.com' } },
    }
  );
  for (const uid of ['newbie', ...Object.keys(STUDENTS)]) await adminDb.collection('handles').doc(uid).set({ uid });
});

afterAll(stopE2e);

describe('a campaign season', () => {
  let entryA = '';
  let entryB = '';
  let broken = false;
  beforeEach(({ skip, onTestFailed }) => {
    skip(broken, 'An earlier step failed.');
    onTestFailed(() => void (broken = true));
  });

  it('an admin creates it from a preset, and students see it once it is published', async () => {
    const boss = await signInAs('boss');
    const preset = applyPreset({ ...emptyCampaign(1), slug: ID, title: 'E2E Season' }, 'redesign');
    // A draft doesn't need dates or every blank filled in.
    await boss.saveCampaign(preset, 'boss', true);
    const draft = await campaignOf(boss, true);
    await expect(boss.setCampaignStatus(draft, 'open', 'boss')).rejects.toThrow(/Set the open, close and winners dates/);
    await expect(getDoc(doc(dbOf('ada'), 'campaigns', ID))).rejects.toMatchObject(REFUSED);

    // The 4-week pace: qualify, review and form teams, build, judge.
    const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();
    const fill = (text: string) => text.replace(/\{\{[^{}]+\}\}/g, 'the prayer app');
    await boss.saveCampaign(
      {
        ...draft,
        tagline: fill(draft.tagline),
        briefMarkdown: fill(draft.briefMarkdown),
        qualifierClosesAt: inDays(7),
        teamsLockAt: inDays(14),
        opensAt: inDays(14),
        closesAt: inDays(21),
        judgingEndsAt: inDays(28),
      },
      'boss',
      false
    );
    await boss.setCampaignStatus(await campaignOf(boss, true), 'open', 'boss');

    const seen = await campaignOf(await signInAs('ada'));
    expect(seen).toMatchObject({ status: 'open', teamMode: 'team', hasQualifier: true, maxChanges: 8, title: 'E2E Season' });
  });

  it('students send the qualifier, and an admin passes them or says what to fix', async () => {
    const newbie = await signInAs('newbie');
    await expect(
      newbie.campaignTeamAction({ action: 'qualifier_submit', campaignId: ID, role: 'designer', links })
    ).rejects.toThrow(/at least 100 XP/);

    for (const uid of Object.keys(STUDENTS)) await sendQualifier(uid);
    for (const uid of ['ada', 'chidi', 'ngozi', 'emeka', 'kemi', 'uche']) await review(uid, true);
    await review('zed', false, 'Two of the problems are the same one.');

    // Tobi is told what to fix, sends it again and passes.
    await review('tobi', false, 'Add a fix for the third problem.');
    const told = await myTeam(await signInAs('tobi'), 'tobi');
    expect(told.qualifier).toMatchObject({ status: 'not_yet', feedback: 'Add a fix for the third problem.' });
    expect(told.player).toBeNull();
    await sendQualifier('tobi');
    await review('tobi', true);
    expect(await inbox('tobi')).toEqual(
      expect.arrayContaining(['Your qualifier for E2E Season needs changes', 'You qualified for E2E Season'])
    );

    const passed = await myTeam(await signInAs('ada'), 'ada');
    expect(passed.qualifier?.status).toBe('passed');
    expect(passed.player).toMatchObject({ role: 'designer', name: '@ada', teamId: null });

    const zed = await signInAs('zed');
    await expect(zed.campaignTeamAction({ action: 'team_join', campaignId: ID, role: 'frontend' })).rejects.toThrow(/Pass the qualifier/);
  });

  it('qualified students invite each other, and are on a team only once they accept', async () => {
    await daysPass(8);
    await expect(sendQualifier('zed')).rejects.toThrow(/qualifier.*has closed/);

    const ada = await signInAs('ada');
    await expect(ada.campaignTeamAction({ action: 'team_invite', campaignId: ID, handle: 'zed' })).rejects.toThrow(/hasn't passed/);
    await ada.campaignTeamAction({ action: 'team_invite', campaignId: ID, handle: '@chidi' });
    await ada.campaignTeamAction({ action: 'team_invite', campaignId: ID, handle: 'tobi' });

    const chidi = await signInAs('chidi');
    const asked = await myTeam(chidi, 'chidi');
    expect(asked.team).toBeNull();
    expect(asked.invitations).toHaveLength(1);
    await chidi.campaignTeamAction({ action: 'team_respond', teamId: asked.invitations[0].id, accept: true });
    const { team } = await firstValue<any>(
      (cb, fail) => chidi.subscribeToMyCampaignTeam({ id: ID, teamMode: 'team', hasQualifier: true }, 'chidi', cb, fail),
      (v) => v.team
    );
    expect(team.members.map((m: any) => m.uid)).toEqual(TEAM_A);
    expect(await inbox('ada')).toContain('@chidi joined your team');

    const boss = await signInAs('boss');
    await expect(boss.campaignTeamAction({ action: 'team_admin_make', campaignId: ID, uids: TEAM_B })).rejects.toThrow(/still form teams/);
  });

  it('when teams lock, open invitations expire and an admin pairs up the rest', async () => {
    await daysPass(7);
    const tobi = await signInAs('tobi');
    const { invitations } = await myTeam(tobi, 'tobi');
    await expect(
      tobi.campaignTeamAction({ action: 'team_respond', teamId: invitations[0].id, accept: true })
    ).rejects.toThrow(/locked/);

    const ngozi = await signInAs('ngozi');
    await expect(ngozi.campaignTeamAction({ action: 'team_admin_make', campaignId: ID, uids: TEAM_B })).rejects.toThrow(/Only administrators/);

    const boss = await signInAs('boss');
    await expect(boss.campaignTeamAction({ action: 'team_admin_make', campaignId: ID, uids: ['emeka', 'tobi'] })).rejects.toThrow(/designer/);
    await boss.campaignTeamAction({ action: 'team_admin_make', campaignId: ID, uids: TEAM_B });
    await boss.campaignTeamAction({ action: 'team_admin_make', campaignId: ID, uids: ['kemi', 'uche'] });
    for (const uid of TEAM_B) {
      const { team } = await myTeam(await signInAs(uid), uid);
      expect(team?.members.map((m) => m.uid)).toEqual(TEAM_B);
      expect(await inbox(uid)).toContain('Your team for E2E Season is ready');
    }
  });

  it('one person enters for the whole team, and only their team can see it before approval', async () => {
    entryA = await enter('chidi');
    await expect(enter('ada')).rejects.toThrow(/already on a team/);
    await expect(enter('zed')).rejects.toThrow(/complete/);
    entryB = await enter('ngozi');

    expect((await getDoc(doc(dbOf('ada'), 'campaignSubmissions', entryA))).get('status')).toBe('pending');
    await expect(getDoc(doc(dbOf('ngozi'), 'campaignSubmissions', entryA))).rejects.toMatchObject(REFUSED);
    // Students can't approve themselves.
    const ada = await signInAs('ada');
    await expect(ada.approveCampaignSubmission(entryA, 'ada')).rejects.toThrow(/administrators/);
  });

  it('a rejected team can fix its entry and send it again', async () => {
    const boss = await signInAs('boss');
    await boss.rejectCampaignSubmission(entryB, 'boss', 'The app link asks for a password.');
    for (const uid of TEAM_B) expect(await inbox(uid)).toContain('Your E2E Season entry needs revision.');
    entryB = await enter('emeka');
  });

  it('approval pays everyone on the team once', async () => {
    const boss = await signInAs('boss');
    await boss.approveCampaignSubmission(entryA, 'boss');
    await boss.approveCampaignSubmission(entryB, 'boss');
    await boss.approveCampaignSubmission(entryB, 'boss');
    for (const uid of [...TEAM_A, ...TEAM_B]) {
      expect((await user(uid)).xp, uid).toBe(START_XP + XP_VALUES.CAMPAIGN_SUBMISSION_APPROVED);
    }
    for (const uid of ['kemi', 'uche', 'zed']) expect((await user(uid)).xp, uid).toBe(START_XP);
  });

  it('other students vote while entries are open, and nobody votes for their own', async () => {
    const zed = await signInAs('zed');
    expect(await zed.toggleCampaignSubmissionVote(entryA, 'zed')).toBe(true);
    const chidi = await signInAs('chidi');
    await expect(chidi.toggleCampaignSubmissionVote(entryA, 'chidi')).rejects.toThrow(/your own/);
    expect((await adminDb.collection('campaignSubmissions').doc(entryA).get()).get('likes')).toBe(1);
    await expect(score('boss', entryA, [1, 1, 1, 1, 1])).rejects.toThrow(/when entries close/);
  });

  it('entries and votes stop when it closes, and judging starts', async () => {
    await daysPass(7);
    await expect(enter('kemi')).rejects.toThrow(/not taking entries/);
    // Skipping the repo check doesn't help: the rules refuse the entry too.
    const kemi = await signInAs('kemi');
    const { team } = await myTeam(kemi, 'kemi');
    await expect(
      kemi.submitCampaignDesign({
        campaign: await campaignOf(kemi), authorUid: 'kemi', displayName: 'kemi', teamSize: 'solo', team,
        repoUrl: repoOf('kemi'), figmaUrl: links.design, appUrl: links.page, changeUrls: [`${repoOf('kemi')}/pull/1`], pitchSummary: 'Late.',
      })
    ).rejects.toMatchObject(REFUSED);
    const ngozi = await signInAs('ngozi');
    await expect(ngozi.toggleCampaignSubmissionVote(entryA, 'ngozi')).rejects.toMatchObject(REFUSED);

    // The preset's rubric: 30, 25, 25, 10 and 10 points.
    await score('boss', entryA, [26, 20, 20, 8, 6], 'Clear headings.');
    await score('judy', entryA, [24, 18, 22, 8, 10], 'Test it with a screen reader.');
    await score('boss', entryB, [10, 10, 10, 1, 1]);
    // Boss thinks again: this replaces the score above.
    await score('boss', entryB, [20, 24, 18, 9, 5], 'Lovely type.');
    await score('judy', entryB, [22, 20, 20, 6, 4]);
    await expect(score('chidi', entryA, [30, 25, 25, 10, 10])).rejects.toThrow(/Only administrators/);
  });

  it('admins see the ranking while scores stay hidden from students', async () => {
    const judy = await signInAs('judy');
    const { rubric } = await campaignOf(judy);
    const scores = await firstValue<any[]>((cb, fail) => judy.subscribeToCampaignScores(ID, cb, fail));
    const entries = await firstValue<any[]>((cb) => judy.subscribeToCampaignSubmissions(cb, 'all'));
    const rows = rankEntries(rubric, entries.filter((e) => e.status === 'approved'), scores);
    expect(rows.map((r) => [r.entry.id, r.rank, r.result?.total, r.result?.judges])).toEqual([
      [entryA, 1, 81, 2],
      [entryB, 2, 74, 2],
    ]);

    const ada = await signInAs('ada');
    await expect(ada.fetchMyEntryResult(ID)).rejects.toThrow(/when the campaign ends/);
    await expect(
      getDocs(query(collection(dbOf('ada'), 'campaignScores'), where('submissionId', '==', entryA)))
    ).rejects.toMatchObject(REFUSED);
  });

  it('an admin crowns the winner and ends it, and each team sees only its own scores', async () => {
    const boss = await signInAs('boss');
    await boss.markCampaignSubmissionWinner(entryA, 'boss');
    await boss.setCampaignStatus(await campaignOf(boss), 'closed', 'boss');
    await expect(score('boss', entryA, [1, 1, 1, 1, 1])).rejects.toThrow(/has ended/);

    for (const uid of TEAM_A) {
      const result = await (await signInAs(uid)).fetchMyEntryResult(ID);
      expect(result).toMatchObject({ total: 81, max: 100, judges: 2 });
      expect([...result!.comments].sort()).toEqual(['Clear headings.', 'Test it with a screen reader.']);
      expect(JSON.stringify(result)).not.toMatch(/boss|judy/);
    }
    expect(await (await signInAs('tobi')).fetchMyEntryResult(ID)).toMatchObject({ total: 74, comments: ['Lovely type.'] });

    const kemi = await signInAs('kemi');
    expect(await kemi.fetchMyEntryResult(ID)).toBeNull();
    const shown = await firstValue<any[]>(
      (cb) => kemi.subscribeToCampaignSubmissions(cb, 'approved_or_winner', 'kemi', ID),
      (list) => list.length === 2
    );
    expect(shown.map((s) => [s.id, s.status])).toEqual([[entryA, 'winner'], [entryB, 'approved']]);
  });

  it('everyone on the winning team gets the winner badge the next time they visit', async () => {
    const badges = async (uid: string) => {
      await (await signInAs(uid)).reportXpEvent({ type: 'DAILY_LOGIN' });
      return ((await user(uid)).badges || []).map((b: any) => b.id);
    };
    for (const uid of TEAM_A) expect(await badges(uid), uid).toEqual(expect.arrayContaining(['campaign_winner', 'campaign_finalist']));
    const tobi = await badges('tobi');
    expect(tobi).toContain('campaign_finalist');
    expect(tobi).not.toContain('campaign_winner');
    expect(await badges('zed')).toEqual([]);
  });

  it('deleting it later leaves nothing behind', async () => {
    const boss = await signInAs('boss');
    await expect(boss.deleteCampaign(await campaignOf(boss), { withEntries: true })).rejects.toThrow(/Archive/);
    await boss.setCampaignStatus(await campaignOf(boss), 'archived', 'boss');
    const archived = await campaignOf(boss, true);
    expect(archived.status).toBe('archived');
    // Both entries, and the one that was rejected.
    expect(await boss.deleteCampaign(archived, { withEntries: true })).toBe(3);
    for (const name of ['campaignSubmissions', 'campaignScores', 'campaignTeams', 'campaignPlayers', 'campaignQualifiers']) {
      expect(await stored(name), name).toEqual([]);
    }
    expect((await adminDb.collection('campaigns').doc(ID).get()).exists).toBe(false);
  });
});
