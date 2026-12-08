import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { generateKeyPairSync, createSign, type KeyObject } from 'node:crypto';
import {
  verifyIdToken,
  verifyAuth,
  getVerifiedGitHubId,
  __setCertFetcherForTests,
  AuthError,
} from '../../api/_lib/admin';

const PROJECT_ID = 'goboard-test-project';
const KID = 'test-key-1';

let privateKey: KeyObject;
let publicPem: string;
let attackerKey: KeyObject;

const b64url = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url');

function sign(header: Record<string, unknown>, payload: Record<string, unknown>, key = privateKey) {
  const input = `${b64url(header)}.${b64url(payload)}`;
  const signer = createSign('RSA-SHA256');
  signer.update(input);
  return `${input}.${signer.sign(key).toString('base64url')}`;
}

const now = () => Math.floor(Date.now() / 1000);

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: 'user-123',
    iat: now() - 60,
    exp: now() + 3600,
    auth_time: now() - 60,
    email: 'student@example.com',
    firebase: {
      sign_in_provider: 'github.com',
      identities: { 'github.com': ['987654'] },
    },
    ...overrides,
  };
}

const header = (overrides: Record<string, unknown> = {}) => ({ alg: 'RS256', kid: KID, typ: 'JWT', ...overrides });

async function expectRejected(token: string, status = 401) {
  const err = await verifyIdToken(token).then(
    () => null,
    (e) => e
  );
  expect(err).toBeInstanceOf(AuthError);
  expect(err.status).toBe(status);
}

beforeAll(() => {
  process.env.VITE_FIREBASE_PROJECT_ID = PROJECT_ID;
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  privateKey = pair.privateKey;
  publicPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  attackerKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
});

beforeEach(() => {
  __setCertFetcherForTests(async () => ({ [KID]: publicPem }));
});

afterAll(() => {
  __setCertFetcherForTests(null);
});

describe('verifyIdToken', () => {
  it('accepts a correctly signed token and returns identity', async () => {
    const result = await verifyIdToken(sign(header(), validPayload()));
    expect(result.uid).toBe('user-123');
    expect(result.email).toBe('student@example.com');
    expect(getVerifiedGitHubId(result)).toBe('987654');
  });

  it('rejects a token signed by someone else', async () => {
    await expectRejected(sign(header(), validPayload(), attackerKey));
  });

  it('rejects a token naming an unknown key (signature check must not be skipped)', async () => {
    await expectRejected(sign(header({ kid: 'not-a-google-key' }), validPayload(), attackerKey));
  });

  it('rejects a token with no key id', async () => {
    await expectRejected(sign(header({ kid: undefined }), validPayload()));
  });

  it('rejects alg "none" and non-RS256 algorithms', async () => {
    const unsigned = `${b64url({ alg: 'none', kid: KID })}.${b64url(validPayload())}.`;
    await expectRejected(unsigned);
    await expectRejected(sign(header({ alg: 'HS256' }), validPayload()));
  });

  it('rejects a missing or wrong audience', async () => {
    const { aud: _aud, ...noAud } = validPayload();
    await expectRejected(sign(header(), noAud));
    await expectRejected(sign(header(), validPayload({ aud: 'another-project' })));
  });

  it('rejects a missing or wrong issuer', async () => {
    const { iss: _iss, ...noIss } = validPayload();
    await expectRejected(sign(header(), noIss));
    await expectRejected(sign(header(), validPayload({ iss: 'https://evil.example.com' })));
  });

  it('rejects expired tokens and tokens without exp', async () => {
    await expectRejected(sign(header(), validPayload({ exp: now() - 3600 })));
    const { exp: _exp, ...noExp } = validPayload();
    await expectRejected(sign(header(), noExp));
  });

  it('rejects tokens issued in the future or without iat', async () => {
    await expectRejected(sign(header(), validPayload({ iat: now() + 3600 })));
    const { iat: _iat, ...noIat } = validPayload();
    await expectRejected(sign(header(), noIat));
  });

  it('rejects a missing subject', async () => {
    const { sub: _sub, ...noSub } = validPayload();
    await expectRejected(sign(header(), noSub));
  });

  it('rejects a tampered payload', async () => {
    const token = sign(header(), validPayload());
    const [h, , s] = token.split('.');
    const forged = `${h}.${b64url(validPayload({ sub: 'admin-uid' }))}.${s}`;
    await expectRejected(forged);
  });

  it('fails closed with 503 when Google certs cannot be loaded', async () => {
    __setCertFetcherForTests(async () => {
      throw new Error('network down');
    });
    await expectRejected(sign(header(), validPayload()), 503);
  });

  it('rejects malformed tokens', async () => {
    await expectRejected('not-a-jwt');
    await expectRejected('a.b');
    await expectRejected('!!!.@@@.###');
  });
});

describe('verifyAuth', () => {
  it('requires a Bearer header', async () => {
    await expect(verifyAuth({ headers: {} })).rejects.toBeInstanceOf(AuthError);
    await expect(verifyAuth({ headers: { authorization: 'Basic abc' } })).rejects.toBeInstanceOf(AuthError);
  });

  it('verifies the Bearer token', async () => {
    const token = sign(header(), validPayload());
    const result = await verifyAuth({ headers: { authorization: `Bearer ${token}` } });
    expect(result.uid).toBe('user-123');
  });
});

describe('getVerifiedGitHubId', () => {
  it('returns null when GitHub is not linked', () => {
    expect(getVerifiedGitHubId({ uid: 'x', identities: {} })).toBeNull();
    expect(getVerifiedGitHubId({ uid: 'x', identities: { 'google.com': ['1'] } })).toBeNull();
  });
});
