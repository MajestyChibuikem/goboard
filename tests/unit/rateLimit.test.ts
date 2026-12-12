import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRateLimiter } from '../../api/_lib/rateLimit';

describe('createRateLimiter', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows up to the limit within a window, then refuses', () => {
    const limiter = createRateLimiter(2, 60_000);
    expect(limiter.check('u1')).toBe(true);
    expect(limiter.check('u1')).toBe(true);
    expect(limiter.check('u1')).toBe(false);
    expect(limiter.check('u2')).toBe(true); // other keys unaffected
  });

  it('resets after the window elapses', () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const limiter = createRateLimiter(1, 60_000);
    expect(limiter.check('u1')).toBe(true);
    expect(limiter.check('u1')).toBe(false);
    vi.setSystemTime(1_000_000 + 60_001);
    expect(limiter.check('u1')).toBe(true);
  });
});
