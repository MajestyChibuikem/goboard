import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateKeyPairSync, createSign, type KeyObject } from 'node:crypto';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc } from 'firebase/firestore';

// End-to-end smoke test of submit → approve → XP (issue #70). Runs against the
// Firestore emulator: `npm run test:e2e`.
//
// What is real: the app's createProject and approveProject, the Firestore security
// rules, the /api/project-availability and /api/xp-event handlers, token checking,
// and the XP ledger. What is stand-in: the signed-in user (a test signing key
// instead of Google's) and the network (fetch('/api/...') calls the handlers directly).

const PROJECT_ID = 'demo-goboard';
const KID = 'e2e-key';
const STUDENT = 'e2e-student';
const ADMIN = 'e2e-admin';

// Which signed-in user the app code is acting as right now.
const session: { db: any; auth: any } = { db: null, auth: { currentUser: null } };
vi.mock('../../services/firebase', () => ({
  get db() {
    return session.db;
  },
  get auth() {
    return session.auth;
  },
  googleProvider: {},
  githubProvider: {},
}));
// The database connection (loaded in the background by the app) is the signed-in user's.
vi.mock('../../services/firestoreDb', async () => ({
  ...(await vi.importActual<object>('firebase/firestore')),
  get db() {
    return session.db;
  },
}));

let env: RulesTestEnvironment;
let signingKey: KeyObject;
const contexts: Record<string, { db: any; token: string }> = {};

function signToken(uid: string, extraClaims: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const input = `${b64({ alg: 'RS256', kid: KID, typ: 'JWT' })}.${b64({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: uid,
    iat: now - 60,
    exp: now + 3600,
    auth_time: now - 60,
    email: `${uid}@example.com`,
    firebase: { sign_in_provider: 'github.com', identities: { 'github.com': [`gh-${uid}`] } },
    ...extraClaims,
  })}`;
  const signer = createSign('RSA-SHA256');
  signer.update(input);
  return `${input}.${signer.sign(signingKey).toString('base64url')}`;
}

// Signs in as `uid` and loads a fresh copy of the app code, as a new browser session
// would. (The app creates its collection references when it loads, bound to that
// user's database connection.)
async function signInAs(uid: string) {
  const ctx = contexts[uid];
  session.db = ctx.db;
  session.auth = { currentUser: { uid, getIdToken: async () => ctx.token } };
  vi.resetModules();
  const service = await import('../../services/firestoreService');
  const xpClient = await import('../../services/xpClient');
  return { ...service, reportXpEvent: xpClient.reportXpEvent };
}

// Every XP call the app makes, with the server's answer.
const xpCalls: Array<{ uid: string; type: string; status: number; body: any }> = [];

// fetch('/api/<name>') runs api/<name>.ts in-process, as Vercel would.
async function fakeFetch(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  const match = /^\/api\/([a-z-]+)$/.exec(url);
  if (!match) throw new Error(`Unexpected fetch in e2e test: ${url}`);
  const { default: handler } = await import(`../../api/${match[1]}.ts`);
  // The server code may have been reloaded by signInAs: point it at the test key again.
  (await import('../../api/_lib/admin')).__setCertFetcherForTests(async () => ({ [KID]: publicCert }));
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(init.headers || {})) headers[k.toLowerCase()] = v;
  const req = { method: init.method || 'GET', headers, body: init.body ? JSON.parse(init.body) : {}, query: {} };
  let status = 200;
  let payload: any = undefined;
  const res: any = {
    status(code: number) {
      status = code;
      return res;
    },
    json(data: any) {
      payload = data;
      return res;
    },
    setHeader: () => res,
    end: () => res,
  };
  await handler(req, res);
  if (match[1] === 'xp-event') {
    xpCalls.push({ uid: session.auth.currentUser?.uid, type: req.body.type, status, body: payload });
  }
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

let publicCert: string;
let XP_VALUES: typeof import('../../api/_lib/xpRules').XP_VALUES;
let adminDb: import('firebase-admin/firestore').Firestore;

async function userXp(uid: string) {
  const snap = await adminDb.collection('users').doc(uid).get();
  return { xp: Number(snap.get('xp')) || 0, ledgerIds: (snap.get('xpLedgerIds') as string[]) || [] };
}

beforeAll(async () => {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error('Run with the Firestore emulator: npm run test:e2e');
  const [hostname, port] = host.split(':');

  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  signingKey = pair.privateKey;
  publicCert = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();

  // Server settings: our test key stands in for the service account; the emulator ignores it.
  process.env.VITE_FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.FIREBASE_CLIENT_EMAIL = `e2e@${PROJECT_ID}.iam.gserviceaccount.com`;
  process.env.FIREBASE_PRIVATE_KEY = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  delete process.env.DISCORD_WEBHOOK_URL;
  delete process.env.DISCORD_PROJECTS_WEBHOOK_URL;

  const adminLib = await import('../../api/_lib/admin');
  adminLib.__setCertFetcherForTests(async () => ({ [KID]: publicCert }));
  adminDb = adminLib.getAdminDb();
  ({ XP_VALUES } = await import('../../api/_lib/xpRules'));

  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: hostname, port: Number(port) },
  });
  await env.clearFirestore();

  contexts[STUDENT] = {
    db: env.authenticatedContext(STUDENT, { email: `${STUDENT}@example.com` }).firestore(),
    token: signToken(STUDENT),
  };
  contexts[ADMIN] = {
    db: env.authenticatedContext(ADMIN, { email: `${ADMIN}@example.com`, admin: true }).firestore(),
    token: signToken(ADMIN, { admin: true }),
  };

  await adminDb.collection('users').doc(STUDENT).set({
    uid: STUDENT,
    displayName: 'E2E Student',
    xp: 0,
    seasonXp: 0,
    xpLedgerIds: [],
    isAdmin: false,
  });

  vi.stubGlobal('fetch', fakeFetch);
  vi.stubGlobal('navigator', { onLine: true });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await env?.cleanup();
});

describe('submit → approve → XP', () => {
  let projectId: string;

  it('a student submits a project: it is pending and pays no XP yet', async () => {
    const { createProject } = await signInAs(STUDENT);
    projectId = await createProject(
      {
        title: 'E2E Attendance Tracker',
        description: 'Takes class attendance with QR codes.',
        studentName: 'E2E Student',
        displayName: 'E2E Student',
        level: '300 Level',
        category: 'Web App' as any,
        techStack: ['React'],
        imageUrl: '',
        status: 'beta',
      } as any,
      STUDENT
    );

    const project = await getDoc(doc(contexts[STUDENT].db, 'projects', projectId));
    expect(project.get('approvalStatus')).toBe('pending');
    expect(project.get('authorUid')).toBe(STUDENT);

    // createProject reports the submission without waiting for it.
    await vi.waitFor(() => expect(xpCalls.some((c) => c.type === 'PROJECT_SUBMITTED')).toBe(true));
    const submitted = xpCalls.find((c) => c.type === 'PROJECT_SUBMITTED')!;
    expect(submitted.status).toBe(200);
    expect(submitted.body).toMatchObject({ awarded: 0, reason: 'PAID_ON_APPROVAL' });
    expect((await userXp(STUDENT)).xp).toBe(0);
  });

  it('the student cannot claim approval XP for their own project', async () => {
    const { reportXpEvent } = await signInAs(STUDENT);
    const result = await reportXpEvent({ type: 'PROJECT_APPROVED', projectId });
    expect(result.awarded).toBe(0);
    expect(xpCalls.at(-1)).toMatchObject({ type: 'PROJECT_APPROVED', status: 403 });
    expect((await userXp(STUDENT)).xp).toBe(0);
  });

  it('an admin approves it: the author is paid once, with a ledger entry per grant', async () => {
    const { approveProject } = await signInAs(ADMIN);
    await approveProject(projectId);

    const project = await getDoc(doc(contexts[ADMIN].db, 'projects', projectId));
    expect(project.get('approvalStatus')).toBe('approved');

    const approved = xpCalls.at(-1)!;
    expect(approved).toMatchObject({ uid: ADMIN, type: 'PROJECT_APPROVED', status: 200 });
    const expected = XP_VALUES.SUBMIT_PROJECT + XP_VALUES.FIRST_PROJECT + XP_VALUES.PROJECT_APPROVED;
    expect(expected).toBeGreaterThan(0);
    expect(approved.body.awarded).toBe(expected);

    const { xp, ledgerIds } = await userXp(STUDENT);
    expect(xp).toBe(expected);
    const keys = [`submit_${projectId}`, `first_${STUDENT}`, `approve_${projectId}`];
    expect(ledgerIds).toEqual(expect.arrayContaining(keys));
    for (const key of keys) {
      const entry = await adminDb.collection('xpLedger').doc(key).get();
      expect(entry.exists, key).toBe(true);
      expect(entry.get('userId') ?? entry.get('uid'), key).toBe(STUDENT);
    }
  });

  it('approving again pays nothing more', async () => {
    const { approveProject } = await signInAs(ADMIN);
    const before = await userXp(STUDENT);
    const ledgerBefore = (await adminDb.collection('xpLedger').get()).size;

    await approveProject(projectId);

    expect(xpCalls.at(-1)).toMatchObject({ type: 'PROJECT_APPROVED', status: 200 });
    expect(xpCalls.at(-1)!.body.awarded).toBe(0);
    expect(await userXp(STUDENT)).toEqual(before);
    expect((await adminDb.collection('xpLedger').get()).size).toBe(ledgerBefore);
  });
});
