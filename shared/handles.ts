// Public profile handles: goboard.app/u/<handle>
//
// 3 to 20 characters, lowercase letters, digits and underscores, starting with a letter.
// Handles live in `handles/{handle}` -> { uid } so uniqueness is a single document lookup.

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 20;
const HANDLE_RE = /^[a-z][a-z0-9_]{2,19}$/;

// Route names, roles and words that would confuse people if someone owned them.
export const RESERVED_HANDLES = new Set([
  'admin', 'administrator', 'api', 'app', 'browse', 'docs', 'doc', 'help', 'support',
  'profile', 'profiles', 'project', 'projects', 'writing', 'writings', 'lit_club', 'litclub',
  'stats', 'welcome', 'login', 'logout', 'signin', 'signup', 'register', 'settings',
  'about', 'terms', 'privacy', 'security', 'goboard', 'gouni', 'official', 'staff',
  'moderator', 'mod', 'root', 'system', 'null', 'undefined', 'me', 'you', 'user', 'users',
  'u', 'www', 'mail', 'email', 'sitemap', 'robots', 'static', 'assets', 'public',
  'leaderboard', 'leaderboards', 'campaign', 'campaigns', 'quest', 'quests', 'discord',
]);

export function normalizeHandle(raw: string): string {
  return String(raw || '').trim().replace(/^@/, '').toLowerCase();
}

/** Returns an error message, or null when the handle is acceptable. */
export function validateHandle(raw: string): string | null {
  const h = normalizeHandle(raw);
  if (h.length < HANDLE_MIN) return `Handles need at least ${HANDLE_MIN} characters.`;
  if (h.length > HANDLE_MAX) return `Handles can be at most ${HANDLE_MAX} characters.`;
  if (!/^[a-z]/.test(h)) return 'Handles must start with a letter.';
  if (!HANDLE_RE.test(h)) return 'Use only lowercase letters, numbers and underscores.';
  if (/__/.test(h)) return 'Handles cannot contain two underscores in a row.';
  if (RESERVED_HANDLES.has(h)) return 'That handle is reserved. Please pick another.';
  return null;
}

export function isValidHandle(raw: string): boolean {
  return validateHandle(raw) === null;
}

/** A best-effort handle from a display name, e.g. "Chinaza Okafor" -> "chinaza_okafor". */
export function suggestHandle(displayName: string, fallback = 'student'): string {
  let h = String(displayName || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_0-9]+|_+$/g, '');
  if (h.length > HANDLE_MAX) h = h.slice(0, HANDLE_MAX).replace(/_+$/, '');
  if (h.length < HANDLE_MIN || RESERVED_HANDLES.has(h)) h = fallback;
  return h;
}

/** Candidate handles to try in order when the base one is taken: base, base2, base3... */
export function handleCandidates(base: string, count = 50): string[] {
  const out = [base];
  for (let i = 2; out.length < count; i++) {
    const suffix = String(i);
    const stem = base.slice(0, HANDLE_MAX - suffix.length).replace(/_+$/, '');
    out.push(`${stem}${suffix}`);
  }
  return out.filter(isValidHandle);
}

/** Path to a user's public profile. Falls back to the uid until they have a handle. */
export function profilePath(user: { handle?: string | null; uid: string }): string {
  return `/u/${user.handle || user.uid}`;
}
