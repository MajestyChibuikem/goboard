import { vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateKeyPairSync, createSign, type KeyObject } from 'node:crypto';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';

// Shared by the end-to-end tests, which run against the Firestore emulator:
// `npm run test:e2e`.
//
// What is real: the app's own data code, the Firestore security rules, the /api
// handlers, token checking, and the XP ledger. What is stand-in: the signed-in user (a
// test signing key instead of Google's) and the network (fetch('/api/...') calls the
// handlers directly, and a test can answer for GitHub).

const PROJECT_ID = 'demo-goboard';
const KID = 'e2e-key';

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

export interface Person {
  uid: string;
  /** Extra claims on their sign-in token, e.g. { admin: true }. */
  claims?: Record<string, unknown>;
  /** Their users/{uid} document, if they have one. */
  profile?: Record<string, unknown>;
}

type GitHub = (path: string) => { status: number; body: unknown };

let env: RulesTestEnvironment;
let signingKey: KeyObject;
let publicCert: string;
let gitHub: GitHub | null = null;
const contexts: Record<string, { claims: Record<string, unknown>; db: any; token: string }> = {};

/** Every XP call the app makes, with the server's answer. */
export const xpCalls: Array<{ uid: string; type: string; status: number; body: any }> = [];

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

const connect = (uid: string, claims: Record<string, unknown>) =>
  env.authenticatedContext(uid, { email: `${uid}@example.com`, ...claims }).firestore();

/**
 * Signs in as `uid` with a new database connection and a fresh copy of the app code, as a
 * new browser session would. (An old connection can first answer with what it remembers,
 * and the app's collection references are bound to the connection it loaded with.)
 */
export async function signInAs(uid: string) {
  const ctx = contexts[uid];
  ctx.db = connect(uid, ctx.claims);
  session.db = ctx.db;
  session.auth = { currentUser: { uid, getIdToken: async () => ctx.token } };
  vi.resetModules();
  const service = await import('../../services/firestoreService');
  const xpClient = await import('../../services/xpClient');
  return { ...service, ...xpClient };
}

/** That user's own database connection, with the security rules applied. */
export const dbOf = (uid: string) => contexts[uid].db;

// Some addresses are served by another file: /api/project-availability is api/names.ts.
const rewrites: Array<{ source: string; destination: string }> = JSON.parse(readFileSync('vercel.json', 'utf8')).rewrites;

// fetch('/api/<name>') runs api/<name>.ts in-process, as Vercel would.
async function fakeFetch(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  const gitHubPath = /^https:\/\/api\.github\.com(\/.*)$/.exec(url)?.[1];
  if (gitHubPath && gitHub) {
    const { status, body } = gitHub(gitHubPath);
    return { ok: status === 200, status, headers: new Headers(), json: async () => body };
  }
  const target = new URL(rewrites.find((w) => w.source === url)?.destination ?? url, 'https://goboard.test');
  const match = /^\/api\/([a-z-]+)$/.exec(target.pathname);
  if (!match) throw new Error(`Unexpected fetch in e2e test: ${url}`);
  const { default: handler } = await import(`../../api/${match[1]}.ts`);
  // The server code may have been reloaded by signInAs: point it at the test key again.
  (await import('../../api/_lib/admin')).__setCertFetcherForTests(async () => ({ [KID]: publicCert }));
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(init.headers || {})) headers[k.toLowerCase()] = v;
  const req = { method: init.method || 'GET', headers, body: init.body ? JSON.parse(init.body) : {}, query: Object.fromEntries(target.searchParams) };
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

/** Empties the emulator's database and adds these people. Returns a connection that skips the rules. */
export async function startE2e(people: Person[], opts: { gitHub?: GitHub } = {}) {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error('Run with the Firestore emulator: npm run test:e2e');
  const [hostname, port] = host.split(':');

  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  signingKey = pair.privateKey;
  publicCert = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  gitHub = opts.gitHub ?? null;

  // Server settings: our test key stands in for the service account; the emulator ignores it.
  process.env.VITE_FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.FIREBASE_CLIENT_EMAIL = `e2e@${PROJECT_ID}.iam.gserviceaccount.com`;
  process.env.FIREBASE_PRIVATE_KEY = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  for (const key of Object.keys(process.env)) if (key.startsWith('DISCORD_')) delete process.env[key];

  const adminLib = await import('../../api/_lib/admin');
  adminLib.__setCertFetcherForTests(async () => ({ [KID]: publicCert }));
  const adminDb = adminLib.getAdminDb();

  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: hostname, port: Number(port) },
  });
  await env.clearFirestore();

  for (const { uid, claims = {}, profile } of people) {
    contexts[uid] = {
      claims,
      db: connect(uid, claims),
      token: signToken(uid, claims),
    };
    if (profile) await adminDb.collection('users').doc(uid).set({ uid, ...profile });
  }

  vi.stubGlobal('fetch', fakeFetch);
  vi.stubGlobal('navigator', { onLine: true });
  return adminDb;
}

export async function stopE2e() {
  vi.unstubAllGlobals();
  await env?.cleanup();
}
