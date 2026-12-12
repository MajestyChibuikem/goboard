import { describe, it, expect, vi, afterEach } from 'vitest';
import { errorCode, friendlyLoadError, friendlySaveError } from '../../services/dataErrors';

const fbErr = (code: string) => Object.assign(new Error('x'), { code });

afterEach(() => vi.unstubAllGlobals());

describe('errorCode', () => {
  it('strips the Firebase prefix and handles anything thrown', () => {
    expect(errorCode(fbErr('firestore/unavailable'))).toBe('unavailable');
    expect(errorCode(fbErr('permission-denied'))).toBe('permission-denied');
    expect(errorCode(new Error('plain'))).toBe('unknown');
    expect(errorCode(undefined)).toBe('unknown');
    expect(errorCode('a string')).toBe('unknown');
  });
});

describe('friendlyLoadError', () => {
  it('explains the common failures in plain words', () => {
    expect(friendlyLoadError(fbErr('resource-exhausted'))).toMatch(/daily limit/);
    expect(friendlyLoadError(fbErr('unavailable'))).toMatch(/offline/);
    expect(friendlyLoadError(fbErr('permission-denied'))).toMatch(/signing in/);
    expect(friendlyLoadError(new Error('boom'))).toMatch(/try again/);
  });

  it('says offline whenever the browser has no connection', () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(friendlyLoadError(fbErr('internal'))).toMatch(/offline/);
  });
});

describe('friendlySaveError', () => {
  it('names what was not saved', () => {
    expect(friendlySaveError(fbErr('unavailable'), 'your comment')).toBe("You seem to be offline, so your comment wasn't saved.");
    expect(friendlySaveError(fbErr('not-found'), 'your comment')).toMatch(/removed/);
    expect(friendlySaveError(new Error('boom'), 'your vote')).toBe("Your vote wasn't saved. Please try again.");
  });
});
