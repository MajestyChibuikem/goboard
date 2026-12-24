import { describe, it, expect, beforeEach } from 'vitest';
import { handleTeamAction, isTeamAction } from '../../api/_lib/campaignTeams';

// Runs the real team actions against a small in-memory Firestore.
type Doc = Record<string, any>;
let data: Record<string, Record<string, Doc>>;
let nextId = 0;
const NOW = Date.parse('2027-01-05T12:00:00Z');
const AFTER_LOCK = Date.parse('2027-01-09T12:00:00Z');

const col = (name: string) => (data[name] ||= {});
const snapOf = (name: string, id: string) => ({ id, exists: id in col(name), data: () => structuredClone(col(name)[id]) });
const refOf = (name: string, id = `auto${++nextId}`): any => ({
  name,
  id,
  get: async () => snapOf(name, id),
  set: async (v: Doc) => void (col(name)[id] = v),
  collection: (sub: string) => ({ doc: (d?: string) => refOf(`${name}/${id}/${sub}`, d) }),
});
const db = {
  collection: (name: string) => ({
    doc: (id?: string) => refOf(name, id),
    where: (field: string, op: string, v: unknown) => ({
      get: async () => ({
        docs: Object.keys(col(name))
          .filter((id) => (op === '==' ? col(name)[id][field] === v : (col(name)[id][field] || []).includes(v)))
          .map((id) => snapOf(name, id)),
      }),
    }),
  }),
  // Nothing is stored unless the whole transaction works, and reads must come first.
  runTransaction: async (fn: any) => {
    const writes: Array<() => void> = [];
    const result = await fn({
      get: async (ref: any) => {
        if (writes.length) throw new Error('Firestore transactions require all reads before all writes');
        return ref.get();
      },
      set: (r: any, v: Doc) => writes.push(() => void (col(r.name)[r.id] = v)),
      update: (r: any, v: Doc) =>
        writes.push(() => {
          if (!(r.id in col(r.name))) throw new Error(`no document to update: ${r.name}/${r.id}`);
          Object.assign(col(r.name)[r.id], v);
        }),
      delete: (r: any) => writes.push(() => void delete col(r.name)[r.id]),
    });
    writes.forEach((w) => w());
    return result;
  },
};

async function act(who: string, action: string, body: Doc = {}, now = NOW) {
  const res: any = { status: (code: number) => ((res.code = code), res), json: (b: any) => ((res.body = b), res) };
  const me = { uid: who, data: data.users[who], isAdmin: async () => who === 'boss' };
  await handleTeamAction(db, action, { campaignId: 'c1', ...body }, me, res, now);
  return res as { code: number; body: { success: boolean; error?: string } };
}
const ok = async (...args: Parameters<typeof act>) => {
  const res = await act(...args);
  expect(res.body.error).toBeUndefined();
  expect(res.code).toBe(200);
};
const refused = async (pattern: RegExp, ...args: Parameters<typeof act>) => {
  const before = JSON.stringify([data.campaignTeams, data.campaignPlayers]);
  const res = await act(...args);
  expect(res.body.error).toMatch(pattern);
  expect(res.code).toBeGreaterThanOrEqual(400);
  expect(JSON.stringify([data.campaignTeams, data.campaignPlayers])).toBe(before);
};
const teams = () => Object.values(col('campaignTeams')).map((t) => [...t.memberUids].sort());
const teamIdOf = (uid: string) => col('campaignPlayers')[`c1__${uid}`]?.teamId ?? null;
const inbox = (uid: string) => Object.values(col(`users/${uid}/notifications`)).map((n) => n.message);
const join = (uid: string, role: string) => ok(uid, 'team_join', { role });

beforeEach(() => {
  const names = ['ada', 'chidi', 'ngozi', 'emeka', 'tobi', 'boss'];
  data = {
    users: { ...Object.fromEntries(names.map((n) => [n, { handle: n, displayName: n, xp: 150 }])), newbie: { handle: 'newbie', xp: 20 } },
    handles: Object.fromEntries([...names, 'newbie'].map((n) => [n, { uid: n }])),
    campaigns: {
      c1: {
        title: 'Prayer Book', status: 'open', teamMode: 'team', minTeamSize: 2, maxTeamSize: 3, minXp: 100,
        teamsLockAt: '2027-01-08T00:00:00Z', opensAt: '2027-01-10T00:00:00Z', closesAt: '2027-01-24T00:00:00Z', judgingEndsAt: '2027-01-30T00:00:00Z',
      },
    },
    campaignTeams: {},
    campaignPlayers: {},
    campaignQualifiers: {},
  };
});

describe('invitations', () => {
  it('puts someone on a team only after they accept, and tells both sides', async () => {
    await join('ada', 'designer');
    await ok('ada', 'team_invite', { handle: '@Chidi', role: 'frontend' });
    expect(teams()).toEqual([['ada']]);
    expect(teamIdOf('chidi')).toBeNull();
    expect(inbox('chidi')).toEqual(['@ada invited you to a team for Prayer Book']);
    // The invitation stays in the bell until teams lock.
    expect(Object.values(col('users/chidi/notifications'))[0].expiresAt).toBe('2027-01-08T00:00:00.000Z');

    await ok('chidi', 'team_respond', { teamId: teamIdOf('ada'), accept: true });
    expect(teams()).toEqual([['ada', 'chidi']]);
    expect(teamIdOf('chidi')).toBe(teamIdOf('ada'));
    expect(col('campaignTeams')[teamIdOf('ada')].memberRoles).toEqual({ ada: 'designer', chidi: 'frontend' });
    expect(inbox('ada')).toEqual(['@chidi joined your team']);
  });

  it('declining leaves them off the team, and they are not asked by it again', async () => {
    await join('ada', 'designer');
    await ok('ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    await ok('chidi', 'team_respond', { teamId: teamIdOf('ada'), accept: false });
    expect(teams()).toEqual([['ada']]);
    expect(inbox('ada')).toEqual(['@chidi declined your team invitation']);
    await refused(/declined your invitation/, 'ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    await refused(/no longer open/, 'chidi', 'team_respond', { teamId: teamIdOf('ada'), accept: true });
  });

  it('accepting one invitation frees the place on the other team', async () => {
    await join('ada', 'designer');
    await join('ngozi', 'designer');
    await join('chidi', 'frontend');
    await ok('ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    await ok('ngozi', 'team_invite', { handle: 'chidi', role: 'frontend' });
    const other = teamIdOf('ngozi');
    await ok('chidi', 'team_respond', { teamId: teamIdOf('ada'), accept: true });
    expect(col('campaignTeams')[other].invitedUids).toEqual([]);
    expect(inbox('ngozi')).toEqual(['@chidi joined another team']);
    await refused(/already on a team/, 'ngozi', 'team_invite', { handle: 'chidi', role: 'frontend' });
  });

  it('someone who started their own team can still accept, but not from a team with others', async () => {
    await join('ada', 'designer');
    await join('chidi', 'frontend');
    await ok('ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    await ok('chidi', 'team_invite', { handle: 'ngozi', role: 'designer' });
    await ok('chidi', 'team_respond', { teamId: teamIdOf('ada'), accept: true });
    expect(teams()).toEqual([['ada', 'chidi']]);

    await join('emeka', 'designer');
    // An old invitation answered after joining a team.
    await ok('emeka', 'team_invite', { handle: 'tobi', role: 'frontend' });
    col('campaignTeams')[teamIdOf('emeka')].invitedUids.push('chidi');
    await refused(/already on a team/, 'chidi', 'team_respond', { teamId: teamIdOf('emeka'), accept: true });
  });

  it('checks the handle, XP, room and roles', async () => {
    await refused(/Sign up with your own role/, 'ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    await join('ada', 'designer');
    await refused(/No GoBoard student/, 'ada', 'team_invite', { handle: 'nobody', role: 'frontend' });
    await refused(/@newbie needs at least 100 XP/, 'ada', 'team_invite', { handle: 'newbie', role: 'frontend' });
    await refused(/already on your own team/, 'ada', 'team_invite', { handle: 'ada', role: 'frontend' });
    await ok('ada', 'team_invite', { handle: 'chidi', role: 'other' });
    await refused(/last place is for a front-end developer/, 'ada', 'team_invite', { handle: 'ngozi', role: 'other' });
    await ok('ada', 'team_invite', { handle: 'ngozi', role: 'frontend' });
    await refused(/at most 3 people/, 'ada', 'team_invite', { handle: 'emeka', role: 'other' });
    await ok('ada', 'team_cancel_invite', { uid: 'chidi' });
    await ok('ada', 'team_invite', { handle: 'emeka', role: 'other' });
    await refused(/You need at least 100 XP/, 'newbie', 'team_join', { role: 'designer' });
  });

  it('lets people leave or drop out', async () => {
    await join('ada', 'designer');
    await ok('ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    await ok('chidi', 'team_respond', { teamId: teamIdOf('ada'), accept: true });
    await refused(/Leave your team/, 'chidi', 'team_join', { role: 'designer' });
    await ok('ada', 'team_leave');
    expect(teams()).toEqual([['chidi']]);
    expect(teamIdOf('ada')).toBeNull();
    expect(inbox('chidi')).toContain('@ada left your team');
    await ok('chidi', 'team_leave', { withdraw: true });
    expect(teams()).toEqual([]);
    expect(Object.keys(col('campaignPlayers'))).toEqual(['c1__ada']);
  });
});

describe('the team deadline', () => {
  it('stops students changing teams, so an unanswered invitation expires', async () => {
    await join('ada', 'designer');
    await ok('ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    const teamId = teamIdOf('ada');
    await refused(/are locked/, 'chidi', 'team_respond', { teamId, accept: true }, AFTER_LOCK);
    await refused(/are locked/, 'emeka', 'team_join', { role: 'designer' }, AFTER_LOCK);
    await refused(/are locked/, 'ada', 'team_leave', {}, AFTER_LOCK);
  });

  it('keeps pairing for admins, and only after the deadline', async () => {
    await join('ada', 'designer');
    await join('chidi', 'frontend');
    const uids = ['ada', 'chidi'];
    await refused(/Only administrators/, 'ada', 'team_admin_make', { uids }, AFTER_LOCK);
    await refused(/after teams lock/, 'boss', 'team_admin_make', { uids });
    await ok('boss', 'team_admin_make', { uids }, AFTER_LOCK);
    expect(teams()).toEqual([['ada', 'chidi']]);
    expect(inbox('ada')).toEqual(['Your team for Prayer Book is ready']);
  });

  it('admin pairing keeps the team rules and never strands anyone', async () => {
    await join('ada', 'designer');
    await ok('ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    await ok('chidi', 'team_respond', { teamId: teamIdOf('ada'), accept: true });
    await join('ngozi', 'designer');
    await join('emeka', 'designer');
    const make = (uids: string[]) => ['boss', 'team_admin_make', { uids }, AFTER_LOCK] as const;
    await refused(/leave @ada without a team/, ...make(['chidi', 'ngozi']));
    await refused(/at least one front-end developer/, ...make(['ngozi', 'emeka']));
    await refused(/at most 3/, ...make(['ada', 'chidi', 'ngozi', 'emeka']));
    await refused(/hasn't signed up/, ...make(['ngozi', 'tobi']));
    await refused(/already a team/, ...make(['ada', 'chidi']));
    await ok(...make(['ada', 'chidi', 'ngozi']));
    expect(teams()).toEqual([['ada', 'chidi', 'ngozi']]);

    // Undo, unless the team has entered.
    col('campaignSubmissions').s1 = { teamId: teamIdOf('ada'), status: 'pending' };
    await refused(/has entered/, 'boss', 'team_admin_split', { teamId: teamIdOf('ada') }, AFTER_LOCK);
    col('campaignSubmissions').s1.status = 'rejected';
    await ok('boss', 'team_admin_split', { teamId: teamIdOf('ada') }, AFTER_LOCK);
    expect(teams()).toEqual([]);
    expect(teamIdOf('ngozi')).toBeNull();
  });
});

describe('the qualifier', () => {
  const DAY = 86400000;
  const AFTER_QUALIFIER = NOW + 1.5 * DAY; // 7 January, before teams lock
  const LINKS = { everyone: 'https://docs.google.com/d/1', design: 'https://figma.com/x', page: 'https://a.dev', code: 'https://github.com/a/b' };
  const send = (uid: string, role: string, now = NOW) => ok(uid, 'qualifier_submit', { role, links: LINKS }, now);
  const stored = (uid: string) => col('campaignQualifiers')[`c1__${uid}`];
  const review = (uid: string, pass: boolean, feedback = '') => ['boss', 'qualifier_review', { uid, pass, feedback, submittedAt: stored(uid)?.submittedAt }] as const;
  const qualify = async (uid: string, role: string) => {
    await send(uid, role);
    await ok(...review(uid, true));
  };
  beforeEach(() => Object.assign(data.campaigns.c1, { hasQualifier: true, qualifierClosesAt: '2027-01-06T12:00:00Z' }));

  it('passing signs the student up in their role, and tells them', async () => {
    await send('ada', 'designer');
    expect(stored('ada')).toMatchObject({ status: 'pending', name: '@ada', links: { everyone: LINKS.everyone, design: LINKS.design } });
    expect(stored('ada').links.page).toBeUndefined();
    expect(col('campaignPlayers')).toEqual({});
    await ok(...review('ada', true));
    expect(stored('ada')).toMatchObject({ status: 'passed', reviewedBy: 'boss' });
    expect(col('campaignPlayers').c1__ada).toMatchObject({ role: 'designer', teamId: null, name: '@ada' });
    expect(inbox('ada')).toEqual(['You qualified for Prayer Book']);
    await refused(/already passed/, 'ada', 'qualifier_submit', { role: 'frontend', links: LINKS });
    await refused(/already passed/, ...review('ada', true));
  });

  it('only admins review, and only the work they looked at', async () => {
    await send('ada', 'designer');
    const [, action, body] = review('ada', true);
    await refused(/Only administrators/, 'ada', action, body);
    await send('ada', 'designer', NOW + 1000);
    await refused(/just sent new work/, 'boss', action, body);
    expect(stored('ada').status).toBe('pending');
    await refused(/no longer exists/, 'boss', action, { uid: 'chidi', pass: true });
  });

  it('a student who has not passed can fix it until it closes', async () => {
    await send('ada', 'designer');
    await refused(/Say what they should fix/, ...review('ada', false));
    await ok(...review('ada', false, 'The text is hard to read.'));
    expect(inbox('ada')).toEqual(['Your qualifier for Prayer Book needs changes']);
    expect(col('campaignPlayers')).toEqual({});
    await send('ada', 'frontend', NOW + 1000);
    expect(stored('ada')).toMatchObject({ status: 'pending', role: 'frontend', feedback: 'The text is hard to read.' });
    await refused(/has closed/, 'ada', 'qualifier_submit', { role: 'designer', links: LINKS }, AFTER_QUALIFIER);
    // Admins can still review what arrived in time.
    await ok(...review('ada', true), AFTER_QUALIFIER);
    expect(col('campaignPlayers').c1__ada.role).toBe('frontend');
  });

  it('checks XP, links and that there is a qualifier', async () => {
    await refused(/You need at least 100 XP/, 'newbie', 'qualifier_submit', { role: 'designer', links: LINKS });
    await refused(/Figma link/, 'ada', 'qualifier_submit', { role: 'designer', links: { everyone: LINKS.everyone } });
    await refused(/Choose your role/, 'ada', 'qualifier_submit', { role: 'boss', links: LINKS });
    data.campaigns.c1.hasQualifier = false;
    await refused(/no qualifier/, 'ada', 'qualifier_submit', { role: 'designer', links: LINKS });
  });

  it('keeps everyone who has not passed off teams', async () => {
    await refused(/Pass the qualifier/, 'ada', 'team_join', { role: 'designer' });
    await qualify('ada', 'designer');
    await refused(/@chidi hasn't passed/, 'ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    await send('chidi', 'frontend');
    await refused(/@chidi hasn't passed/, 'ada', 'team_invite', { handle: 'chidi', role: 'frontend' });
    await ok(...review('chidi', true));
    // The role comes from the qualifier, whatever the inviter asks for.
    await ok('ada', 'team_invite', { handle: 'chidi', role: 'designer' });
    await ok('chidi', 'team_respond', { teamId: teamIdOf('ada'), accept: true });
    expect(col('campaignTeams')[teamIdOf('ada')].memberRoles).toEqual({ ada: 'designer', chidi: 'frontend' });
    await refused(/already on a team/, ...review('chidi', false, 'Changed my mind'));
  });

  it('holds for invitations and pairing when a result is undone', async () => {
    await qualify('ada', 'designer');
    await qualify('chidi', 'frontend');
    await ok('ada', 'team_invite', { handle: 'chidi' });
    await ok(...review('chidi', false, 'The page scrolls sideways.'));
    expect(Object.keys(col('campaignPlayers'))).toEqual(['c1__ada']);
    await refused(/Pass the qualifier/, 'chidi', 'team_respond', { teamId: teamIdOf('ada'), accept: true });
    // Signed up from before the campaign had a qualifier.
    col('campaignPlayers').c1__emeka = { uid: 'emeka', name: '@emeka', role: 'frontend', campaignId: 'c1', teamId: null };
    await refused(/@emeka hasn't passed/, 'boss', 'team_admin_make', { uids: ['ada', 'emeka'] }, AFTER_LOCK);
  });

  it('a late pass can still be paired, and someone who dropped out can come back in their role', async () => {
    await qualify('ada', 'designer');
    await ok('ada', 'team_leave', { withdraw: true });
    await ok('ada', 'team_join', { role: 'frontend' });
    expect(col('campaignPlayers').c1__ada.role).toBe('designer');
    await send('chidi', 'frontend');
    await ok(...review('chidi', true), AFTER_LOCK);
    await ok('boss', 'team_admin_make', { uids: ['ada', 'chidi'] }, AFTER_LOCK);
    expect(teams()).toEqual([['ada', 'chidi']]);
  });
});

it('only handles team actions', () => {
  expect(isTeamAction('team_join')).toBe(true);
  for (const other of ['check_quest', 'toString', undefined]) expect(isTeamAction(other)).toBe(false);
});
