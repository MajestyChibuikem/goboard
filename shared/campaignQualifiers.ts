// Qualifiers for team campaigns: a small task students pass before they can compete.
// Pure, so the browser, the server and the tests share one set of rules.
//
// How it works:
//  1. Before campaign.qualifierClosesAt a student picks a role and sends links to their
//     work: the task for everyone, plus their role's own (campaignQualifiers/{campaignId}__{uid}).
//  2. An admin passes it, or says what to fix. They can send it again until it closes.
//  3. Passing signs the student up in that role. Everyone who passes competes.
// Only the server writes these documents (api/_lib/campaignTeams.ts).

import { needsQualifier, type Campaign } from './campaigns.js';
import { isCampaignRole, isHttpsUrl, teamStage, type CampaignRole } from './campaignTeams.js';

export const QUALIFIER_FEEDBACK_MAX = 1000;
const LINK_MAX = 500;

export type QualifierLinkKey = 'everyone' | 'design' | 'page' | 'code';
export type QualifierLinks = Partial<Record<QualifierLinkKey, string>>;
export const QUALIFIER_LINK_LABEL: Record<QualifierLinkKey, string> = {
  everyone: 'Link to your work',
  design: 'Figma link',
  page: 'Link to your page online',
  code: 'Link to its code on GitHub',
};
/** The links each role sends, besides the one for everyone. */
export const ROLE_LINKS: Record<CampaignRole, QualifierLinkKey[]> = {
  designer: ['design'],
  frontend: ['page', 'code'],
  other: [],
};

export type QualifierStatus = 'pending' | 'passed' | 'not_yet';

export interface CampaignQualifier {
  campaignId: string;
  uid: string;
  name: string;
  role: CampaignRole;
  links: QualifierLinks;
  status: QualifierStatus;
  /** What the admin asked them to fix. Kept when they send it again. */
  feedback: string;
  submittedAt: string; // ISO
}

export function qualifierFromData(d: Record<string, any>): CampaignQualifier {
  const links: QualifierLinks = {};
  for (const key of Object.keys(QUALIFIER_LINK_LABEL) as QualifierLinkKey[]) {
    if (typeof d.links?.[key] === 'string') links[key] = d.links[key];
  }
  return {
    campaignId: String(d.campaignId || ''),
    uid: String(d.uid || ''),
    name: String(d.name || 'Student'),
    role: isCampaignRole(d.role) ? d.role : 'other',
    links,
    status: d.status === 'passed' || d.status === 'not_yet' ? d.status : 'pending',
    feedback: String(d.feedback || ''),
    submittedAt: String(d.submittedAt || ''),
  };
}

type StageRules = Pick<Campaign, 'status' | 'teamMode' | 'teamsLockAt' | 'closesAt' | 'hasQualifier' | 'qualifierClosesAt'>;

/** 'none' when there is no qualifier, or the campaign isn't running. */
export function qualifierStage(c: StageRules, now = Date.now()): 'none' | 'open' | 'closed' {
  if (!needsQualifier(c) || teamStage(c, now) === 'over') return 'none';
  return now < Date.parse(c.qualifierClosesAt) ? 'open' : 'closed';
}

/** The button that takes students to the Your Team tab, or null once teams are locked. */
export function teamButtonLabel(c: StageRules, now = Date.now()): string | null {
  if (teamStage(c, now) !== 'forming') return null;
  if (!needsQualifier(c)) return 'Join or form a team';
  return qualifierStage(c, now) === 'open' ? 'Take the qualifier' : 'Go to your team';
}

/** Keeps only the links this role sends, or says which one is missing. */
export function checkQualifierLinks(role: CampaignRole, given: unknown): { links: QualifierLinks; error: string | null } {
  const links: QualifierLinks = {};
  for (const key of ['everyone', ...ROLE_LINKS[role]] as QualifierLinkKey[]) {
    const raw = (given as Record<string, unknown> | null | undefined)?.[key];
    const url = typeof raw === 'string' ? raw.trim() : '';
    if (!isHttpsUrl(url) || url.length > LINK_MAX) {
      const name = key === 'everyone' ? 'the task for everyone' : `“${QUALIFIER_LINK_LABEL[key]}”`;
      return { links: {}, error: `Add a link that starts with https:// for ${name}.` };
    }
    links[key] = url;
  }
  return { links, error: null };
}
