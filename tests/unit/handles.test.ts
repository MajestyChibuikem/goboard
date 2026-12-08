import { describe, it, expect } from 'vitest';
import {
  validateHandle,
  normalizeHandle,
  suggestHandle,
  handleCandidates,
  profilePath,
} from '../../shared/handles';

describe('validateHandle', () => {
  it.each(['ada', 'chinaza_okafor', 'dev2026', 'a_b_c', 'abcdefghijklmnopqrst'])('accepts %s', (h) => {
    expect(validateHandle(h)).toBeNull();
  });

  it.each([
    ['ab', /at least/],
    ['abcdefghijklmnopqrstu', /at most/],
    ['1ada', /start with a letter/],
    ['_ada', /start with a letter/],
    ['ada-lovelace', /only lowercase/],
    ['ada.l', /only lowercase/],
    ['ada__l', /two underscores/],
    ['admin', /reserved/],
    ['docs', /reserved/],
  ])('rejects %s', (h, msg) => {
    expect(validateHandle(h)).toMatch(msg);
  });

  it('normalizes case and a leading @ before validating', () => {
    expect(normalizeHandle('  @Ada_L ')).toBe('ada_l');
    expect(validateHandle('@Ada_L')).toBeNull();
  });
});

describe('suggestHandle', () => {
  it('builds a handle from a display name', () => {
    expect(suggestHandle('Chinaza Okafor')).toBe('chinaza_okafor');
    expect(suggestHandle('  Émeka  O. N. ')).toBe('emeka_o_n');
  });
  it('strips leading digits and trims to length', () => {
    expect(suggestHandle('2Pac Shakur')).toBe('pac_shakur');
    expect(suggestHandle('Abcdefghij Klmnopqrstuv').length).toBeLessThanOrEqual(20);
  });
  it('falls back when nothing usable is left', () => {
    expect(suggestHandle('李')).toBe('student');
    expect(suggestHandle('Admin')).toBe('student');
  });
});

describe('handleCandidates', () => {
  it('appends numbers and stays within length', () => {
    const c = handleCandidates('abcdefghijklmnopqrst', 5);
    expect(c[0]).toBe('abcdefghijklmnopqrst');
    expect(c[1]).toBe('abcdefghijklmnopqrs2');
    expect(c.every((h) => h.length <= 20)).toBe(true);
  });
});

describe('profilePath', () => {
  it('prefers the handle and falls back to uid', () => {
    expect(profilePath({ handle: 'ada', uid: 'u1' })).toBe('/u/ada');
    expect(profilePath({ uid: 'u1' })).toBe('/u/u1');
  });
});
