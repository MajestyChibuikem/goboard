import { getApps, getApp, initializeApp, cert, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

function parseServiceAccount(raw: string | undefined): any | null {
  if (!raw || typeof raw !== 'string') return null;
  let str = raw.trim();

  // Strip wrapping single or double quotes repeatedly if nested
  while (
    (str.startsWith("'") && str.endsWith("'")) ||
    (str.startsWith('"') && str.endsWith('"'))
  ) {
    str = str.slice(1, -1).trim();
  }

  // Attempt 1: Direct JSON parse
  try {
    const parsed = JSON.parse(str);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {}

  // Attempt 2: If the string was double-escaped JSON (e.g. "{\"type\"...")
  try {
    const unescaped = str.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    const parsed = JSON.parse(unescaped);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {}

  // Attempt 3: Base64 decode
  try {
    const decoded = Buffer.from(str, 'base64').toString('utf-8');
    const parsed = JSON.parse(decoded);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {}

  // Attempt 4: Character-by-character scan fixing unescaped newlines/tabs inside string literals
  // (Extremely common when multi-line PEM private keys are pasted into Vercel UI text fields)
  try {
    let inString = false;
    let escaped = false;
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if (c === '\\' && inString) {
        escaped = !escaped;
        out += c;
        continue;
      }
      if (c === '"' && !escaped) {
        inString = !inString;
        out += c;
        continue;
      }
      escaped = false;
      if (inString) {
        if (c === '\n') out += '\\n';
        else if (c === '\r') out += '\\r';
        else if (c === '\t') out += '\\t';
        else out += c;
      } else {
        out += c;
      }
    }
    const parsed = JSON.parse(out);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {}

  return null;
}

function normalizePrivateKey(key: string | undefined): string {
  if (!key || typeof key !== 'string') return '';
  let k = key.trim();
  while (
    (k.startsWith('"') && k.endsWith('"')) ||
    (k.startsWith("'") && k.endsWith("'"))
  ) {
    k = k.slice(1, -1).trim();
  }
  k = k.replace(/\\\\n/g, '\n').replace(/\\n/g, '\n');
  k = k.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return k.trim();
}

export function hasServiceAccountCredentials(): boolean {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const sa = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
    if (sa && (sa.private_key || sa.privateKey) && (sa.client_email || sa.clientEmail)) {
      return true;
    }
  }
  if (process.env.FIREBASE_PRIVATE_KEY && process.env.FIREBASE_CLIENT_EMAIL) {
    return true;
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return true;
  }
  return false;
}

export function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  // Option 1: Entire service account JSON stored in FIREBASE_SERVICE_ACCOUNT
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    try {
      const serviceAccount = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
      const clientEmail = serviceAccount?.client_email || serviceAccount?.clientEmail;
      let rawKey = serviceAccount?.private_key || serviceAccount?.privateKey;
      const projectId =
        serviceAccount?.project_id ||
        serviceAccount?.projectId ||
        process.env.VITE_FIREBASE_PROJECT_ID ||
        process.env.FIREBASE_PROJECT_ID ||
        'gotechboard-7af85';

      if (clientEmail && rawKey) {
        const privateKey = normalizePrivateKey(rawKey);
        console.log(`[admin] Initializing Firebase Admin with service account for ${clientEmail} (${projectId})`);
        return initializeApp({
          credential: cert({
            projectId,
            clientEmail,
            privateKey,
          }),
          projectId,
        });
      }
    } catch (saErr: any) {
      console.error('[admin] Failed to initialize service account credential:', saErr?.message);
    }
  }

  // Option 2: Individual env vars for private key and client email
  if (process.env.FIREBASE_PRIVATE_KEY && process.env.FIREBASE_CLIENT_EMAIL) {
    try {
      const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
      const projectId =
        process.env.VITE_FIREBASE_PROJECT_ID ||
        process.env.FIREBASE_PROJECT_ID ||
        'gotechboard-7af85';
      const clientEmail = process.env.FIREBASE_CLIENT_EMAIL.trim();
      console.log(`[admin] Initializing Firebase Admin with individual env vars for ${clientEmail} (${projectId})`);
      return initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
        projectId,
      });
    } catch (indErr: any) {
      console.error('[admin] Failed to initialize individual env credentials:', indErr?.message);
    }
  }

  // Option 3: Default application credentials
  console.warn('[admin] No service account credentials detected in environment; falling back to default app credentials.');
  return initializeApp({
    projectId:
      process.env.VITE_FIREBASE_PROJECT_ID ||
      process.env.FIREBASE_PROJECT_ID ||
      'gotechboard-7af85',
  });
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}

// NOTE: Do not import `firebase-admin/auth` anywhere in the serverless API.
// It loads `jwks-rsa`, which `require()`s the ESM-only `jose` package and crashes
// the function on Vercel ("require() of ES Module ... not supported").
// ID tokens are verified below with node:crypto instead.

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}

export interface VerifiedToken {
  uid: string;
  email?: string;
  signInProvider?: string;
  identities: Record<string, string[]>;
  /** True when the token carries the `admin: true` custom claim (set by scripts/set-admin.ts). */
  admin: boolean;
}

type CertFetcher = () => Promise<Record<string, string>>;

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const CLOCK_SKEW_SEC = 300;

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) throw new Error(`Failed to fetch Google public certs: ${res.status}`);
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;
  cachedCerts = { certs, expiresAt: Date.now() + maxAgeSec * 1000 };
  return certs;
}

let certFetcher: CertFetcher = fetchGooglePublicCerts;

/** Test hook: replace the Google cert source. Pass null to restore the default. */
export function __setCertFetcherForTests(fetcher: CertFetcher | null): void {
  certFetcher = fetcher || fetchGooglePublicCerts;
  cachedCerts = null;
}

export function getExpectedProjectId(): string {
  return (
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    'gotechboard-7af85'
  );
}

function decodeSegment(segment: string): any {
  try {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  } catch {
    throw new AuthError('Invalid ID token encoding.');
  }
}

/**
 * Verifies a Firebase ID token. Fails closed: any token that cannot be fully
 * verified (unknown key, bad signature, missing or wrong claims) is rejected.
 */
export async function verifyIdToken(
  idToken: string,
  nowSec: number = Math.floor(Date.now() / 1000)
): Promise<VerifiedToken> {
  if (typeof idToken !== 'string' || idToken.length > 8192) {
    throw new AuthError('Invalid ID token.');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3 || parts.some((p) => !p)) {
    throw new AuthError('Invalid ID token format.');
  }

  const header = decodeSegment(parts[0]);
  const payload = decodeSegment(parts[1]);
  const projectId = getExpectedProjectId();

  if (header?.alg !== 'RS256') {
    throw new AuthError('ID token has an unsupported algorithm.');
  }
  if (typeof header.kid !== 'string' || !header.kid) {
    throw new AuthError('ID token has no key ID.');
  }
  if (typeof payload?.exp !== 'number' || payload.exp + CLOCK_SKEW_SEC < nowSec) {
    throw new AuthError('ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat - CLOCK_SKEW_SEC > nowSec) {
    throw new AuthError('ID token has an invalid issued-at time.');
  }
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== 'number' || payload.auth_time - CLOCK_SKEW_SEC > nowSec)
  ) {
    throw new AuthError('ID token has an invalid auth time.');
  }
  if (payload.aud !== projectId) {
    throw new AuthError('ID token has an invalid audience.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new AuthError('ID token has an invalid issuer.');
  }
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    throw new AuthError('ID token has an invalid subject.');
  }

  let certs: Record<string, string>;
  try {
    certs = await certFetcher();
  } catch (err: any) {
    console.error('[admin] Could not load Google public certs:', err?.message);
    throw new AuthError('Authentication is temporarily unavailable. Please retry.', 503);
  }

  const cert = certs[header.kid];
  if (!cert) {
    throw new AuthError('ID token was signed with an unknown key.');
  }

  const crypto = await import('node:crypto');
  let valid = false;
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    valid = verifier.verify(cert, Buffer.from(parts[2], 'base64url'));
  } catch {
    valid = false;
  }
  if (!valid) {
    throw new AuthError('ID token signature verification failed.');
  }

  const firebaseData = payload.firebase || {};
  return {
    uid: payload.sub,
    admin: payload.admin === true,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    signInProvider: firebaseData.sign_in_provider,
    identities:
      firebaseData.identities && typeof firebaseData.identities === 'object'
        ? firebaseData.identities
        : {},
  };
}

/** Reads the Bearer token from a request and verifies it. Throws AuthError. */
export async function verifyAuth(req: any): Promise<VerifiedToken> {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    throw new AuthError('Missing or invalid Authorization header.');
  }
  return verifyIdToken(authHeader.slice('Bearer '.length).trim());
}

/** The caller's verified GitHub numeric account ID, if GitHub is linked in Firebase Auth. */
export function getVerifiedGitHubId(token: VerifiedToken): string | null {
  const ids = token.identities?.['github.com'];
  return Array.isArray(ids) && ids.length > 0 ? String(ids[0]) : null;
}

/**
 * Whether the signed-in caller is an admin: the `admin: true` claim on their login
 * token (no database read), or, until every admin has the claim, `isAdmin: true` on
 * users/{uid}. Pass the caller's user document if it's already been read.
 * scripts/set-admin.ts sets both together.
 */
export async function isAdminCaller(
  token: VerifiedToken,
  db: Firestore,
  callerData?: Record<string, any> | null
): Promise<boolean> {
  if (token.admin) return true;
  if (callerData !== undefined) return callerData?.isAdmin === true;
  const snap = await db.collection('users').doc(token.uid).get();
  return snap.exists && snap.data()?.isAdmin === true;
}
