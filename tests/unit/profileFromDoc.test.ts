import { describe, it, expect, vi, afterEach } from 'vitest';
import { blankProfile, profileFromUserDoc, withPrivateDetails, getEffectiveStreak } from '../../contexts/profileFromDoc';

const authUser = { uid: 'u1', displayName: 'Ada Obi', email: 'ada@example.com', photoURL: null };
const noOnboarding = () => null;

afterEach(() => vi.useRealTimers());

describe('profileFromUserDoc', () => {
  it('starts from a blank profile and applies the document', () => {
    const p = profileFromUserDoc(null, { xp: 120, displayName: 'Ada', department: 'CS' }, authUser, noOnboarding);
    expect(p.uid).toBe('u1');
    expect(p.displayName).toBe('Ada');
    expect(p.xp).toBe(120);
    expect(p.rank).not.toBe('Freshman Coder'); // rank follows XP
    expect(p.department).toBe('CS');
    expect(p.email).toBe('ada@example.com');
  });

  it('keeps current values for fields the document leaves out', () => {
    const prev = { ...blankProfile(authUser), bio: 'hello', handle: 'ada', handleLocked: true, interests: ['web'] };
    const p = profileFromUserDoc(prev, { xp: 5 }, authUser, noOnboarding);
    expect(p.bio).toBe('hello');
    expect(p.handle).toBe('ada');
    expect(p.handleLocked).toBe(true);
    expect(p.interests).toEqual(['web']);
  });

  it('lets the document clear the GitHub link and the handle lock', () => {
    const prev = { ...blankProfile(authUser), githubUsernameLower: 'ada', handleLocked: true };
    const p = profileFromUserDoc(prev, { githubUsernameLower: null, handleLocked: false }, authUser, noOnboarding);
    expect(p.githubUsernameLower).toBeNull();
    expect(p.handleLocked).toBe(false);
  });

  it('passes the onboarding date through the resolver', () => {
    const resolve = vi.fn(() => '2026-12-01T00:00:00.000Z');
    const p = profileFromUserDoc(null, { onboardingCompletedAt: 'x' }, authUser, resolve);
    expect(resolve).toHaveBeenCalledWith('u1', { onboardingCompletedAt: 'x' }, undefined);
    expect(p.onboardingCompletedAt).toBe('2026-12-01T00:00:00.000Z');
  });

  it('drops a streak whose last login was before yesterday', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T10:00:00Z'));
    expect(getEffectiveStreak(4, '2026-12-11')).toBe(4);
    expect(getEffectiveStreak(4, '2026-12-09')).toBe(0);
    expect(profileFromUserDoc(null, { streakDays: 4, lastLoginDate: '2026-12-09' }, authUser, noOnboarding).streakDays).toBe(0);
  });
});

describe('withPrivateDetails', () => {
  const profile = blankProfile(authUser);

  it('leaves the profile alone until the private details arrive', () => {
    expect(withPrivateDetails(profile, null, 'ada@example.com')).toBe(profile);
    expect(withPrivateDetails(null, { email: 'x' }, null)).toBeNull();
  });

  it('lays email, bank details and the ID card over the profile', () => {
    const bank = { bankName: 'GTB', accountNumber: '0123456789', accountName: 'Ada Obi' } as any;
    const p = withPrivateDetails(profile, { email: 'private@example.com', bankDetails: bank, studentIdCardUrl: 'https://img/id.png' }, 'ada@example.com')!;
    expect(p.email).toBe('private@example.com');
    expect(p.bankDetails).toEqual(bank);
    expect(p.studentIdCardUrl).toBe('https://img/id.png');
  });

  it('falls back to the sign-in email when none is stored', () => {
    expect(withPrivateDetails(profile, {}, 'signin@example.com')!.email).toBe('signin@example.com');
  });
});
