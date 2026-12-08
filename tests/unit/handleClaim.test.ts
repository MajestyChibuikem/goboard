import { describe, it, expect } from 'vitest';
import { decideHandleClaim } from '../../api/_lib/handleClaim';

const base = {
  uid: 'alice',
  rawHandle: 'ada',
  currentOwnerUid: null,
  userExists: true,
  userHandle: null,
  userHandleLocked: false,
};

describe('decideHandleClaim', () => {
  it('claims a free handle', () => {
    expect(decideHandleClaim(base)).toEqual({ ok: true, handle: 'ada', releaseHandle: null, noop: false });
  });

  it('normalizes input', () => {
    expect(decideHandleClaim({ ...base, rawHandle: '@Ada' })).toMatchObject({ ok: true, handle: 'ada' });
  });

  it('rejects invalid and reserved handles', () => {
    expect(decideHandleClaim({ ...base, rawHandle: 'a' })).toMatchObject({ ok: false, status: 400 });
    expect(decideHandleClaim({ ...base, rawHandle: 'admin' })).toMatchObject({ ok: false, status: 400 });
    expect(decideHandleClaim({ ...base, rawHandle: 42 })).toMatchObject({ ok: false, status: 400 });
  });

  it('rejects a handle someone else owns', () => {
    expect(decideHandleClaim({ ...base, currentOwnerUid: 'bob' })).toMatchObject({ ok: false, status: 409 });
  });

  it('lets an auto-assigned handle be swapped once, releasing the old one', () => {
    expect(decideHandleClaim({ ...base, userHandle: 'alice2', userHandleLocked: false })).toEqual({
      ok: true,
      handle: 'ada',
      releaseHandle: 'alice2',
      noop: false,
    });
  });

  it('refuses to change a locked handle', () => {
    expect(decideHandleClaim({ ...base, userHandle: 'alice', userHandleLocked: true })).toMatchObject({
      ok: false,
      status: 409,
    });
  });

  it('confirming your own auto handle locks it; re-claiming a locked one is a no-op', () => {
    expect(decideHandleClaim({ ...base, rawHandle: 'alice', userHandle: 'alice', currentOwnerUid: 'alice' })).toMatchObject({
      ok: true,
      noop: false,
    });
    expect(
      decideHandleClaim({ ...base, rawHandle: 'alice', userHandle: 'alice', currentOwnerUid: 'alice', userHandleLocked: true })
    ).toMatchObject({ ok: true, noop: true });
  });

  it('requires a profile', () => {
    expect(decideHandleClaim({ ...base, userExists: false })).toMatchObject({ ok: false, status: 404 });
  });
});
