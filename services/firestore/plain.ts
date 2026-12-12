// Data helpers that don't need the database library, so they're available before it
// loads (moved here unchanged from economy.ts, notifications.ts and shared.ts).
import { CampaignConfig, Project } from '../../types';
import { projectFromStoredFields } from '../projectMapper';

const DEFAULT_PAYDAY_STORAGE_KEY = 'goboard_default_payday_iso_v1';

function getPersistentDefaultPaydayIso(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = window.localStorage.getItem(DEFAULT_PAYDAY_STORAGE_KEY);
      if (existing && !Number.isNaN(new Date(existing).getTime())) {
        return existing;
      }
      const created = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      window.localStorage.setItem(DEFAULT_PAYDAY_STORAGE_KEY, created);
      return created;
    }
  } catch {
    // Ignore storage access errors
  }
  return '2026-11-05T18:00:00.000Z';
}

export const DEFAULT_CAMPAIGN_CONFIG: CampaignConfig = {
  seasonNumber: 1,
  title: 'Season 1: Exam Question Paper Bounty',
  description: 'Collect exam question papers, earn 500 GoCoins per approved course, and get paid automatically on Payday!',
  rewardPerPaper: 500,
  nairaPer500Coins: 500,
  paydayDate: getPersistentDefaultPaydayIso(),
  isActive: true,
  maxSubmissionsPerCourse: 5,
};

export function normalizeCampaignConfig(raw?: Record<string, any> | null): CampaignConfig {
  if (!raw) return DEFAULT_CAMPAIGN_CONFIG;

  let paydayDate = DEFAULT_CAMPAIGN_CONFIG.paydayDate;
  const rawDate = raw.paydayDate;
  if (rawDate) {
    if (typeof rawDate?.toDate === 'function') {
      paydayDate = rawDate.toDate().toISOString();
    } else if (typeof rawDate?.seconds === 'number') {
      paydayDate = new Date(rawDate.seconds * 1000).toISOString();
    } else {
      const parsed = new Date(rawDate);
      if (!Number.isNaN(parsed.getTime())) {
        paydayDate = parsed.toISOString();
      }
    }
  }

  return {
    ...DEFAULT_CAMPAIGN_CONFIG,
    ...raw,
    seasonNumber: Number(raw.seasonNumber ?? DEFAULT_CAMPAIGN_CONFIG.seasonNumber),
    rewardPerPaper: Number(raw.rewardPerPaper ?? DEFAULT_CAMPAIGN_CONFIG.rewardPerPaper),
    nairaPer500Coins: Number(raw.nairaPer500Coins ?? DEFAULT_CAMPAIGN_CONFIG.nairaPer500Coins),
    maxSubmissionsPerCourse: Number(raw.maxSubmissionsPerCourse ?? DEFAULT_CAMPAIGN_CONFIG.maxSubmissionsPerCourse),
    isActive: raw.isActive ?? DEFAULT_CAMPAIGN_CONFIG.isActive,
    paydayDate,
  };
}

export function normalizeCourseCode(code: string): string {
  if (!code) return '';
  // Strip slashes and non-alphanumeric characters so it is always a safe Firestore doc ID
  const clean = code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const match = clean.match(/^([A-Z]+)\s*(\d+[A-Z]?)$/);
  if (match) {
    return `${match[1]} ${match[2]}`;
  }
  return clean;
}

export function parseMentions(text: string): string[] {
  // Matches @Name or @FirstName LastName (up to 3 words, bounded by punctuation or space)
  const mentionRegex = /@([a-zA-Z0-9_.-]+(?:\s+[a-zA-Z0-9_.-]+){0,2})(?=[,!?\s]|$)/g;
  const mentions: string[] = [];
  let match;

  while ((match = mentionRegex.exec(text)) !== null) {
    const mention = match[1].trim();
    if (mention && !mentions.includes(mention)) {
      mentions.push(mention);
    }
  }

  return mentions;
}

// ─── Helpers ───

/**
 * Recursively strips undefined fields from nested objects and arrays so Firestore
 * never throws "Unsupported field value: undefined". Preserves Dates, Timestamps, and FieldValues.
 */
export function sanitizeFirestoreData<T>(val: T): T {
  if (val === null || val === undefined) {
    return val;
  }
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined)
      .map((item) => sanitizeFirestoreData(item)) as unknown as T;
  }
  if (typeof val === 'object') {
    const proto = Object.getPrototypeOf(val);
    if (proto === Object.prototype || proto === null) {
      const res: Record<string, any> = {};
      for (const [k, v] of Object.entries(val)) {
        if (v !== undefined) {
          res[k] = sanitizeFirestoreData(v);
        }
      }
      return res as T;
    }
  }
  return val;
}

/** A project from its raw stored fields (e.g. the copy api/render.ts sends with the page). */
export function projectFromData(id: string, data: any): Project {
  return projectFromStoredFields(id, data);
}
