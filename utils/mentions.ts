// @-tags in comments.
//
// A tag is shown as plain "@Display Name" text, and the comment also stores who it
// points at (`mentions: [{ uid, name }]`). Display names aren't unique, so the uid,
// chosen from the suggestion list, is what links and notifies the right person.

export interface Mention {
  uid: string;
  name: string;
}

const MAX_QUERY = 30;

/**
 * The "@..." being typed just before the caret, if any. The @ must start the text or
 * follow whitespace or an opening bracket (so emails don't count), and the query can't
 * span lines or have more than two spaces ("@Ada Lovelace" is fine).
 */
export function activeMentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at === -1) return null;
  if (at > 0 && !/[\s([{]/.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (query.length > MAX_QUERY || /[\n\r@]/.test(query) || /^\s/.test(query)) return null;
  if ((query.match(/ /g) || []).length > 2) return null;
  return { start: at, query };
}

/** Replaces the "@query" ending at `caret` with "@Name " and returns the new text and caret. */
export function insertMention(text: string, caret: number, start: number, name: string): { text: string; caret: number } {
  const inserted = `@${name} `;
  const next = text.slice(0, start) + inserted + text.slice(caret).replace(/^ /, '');
  return { text: next, caret: start + inserted.length };
}

/** Tags whose "@Name" is still in the text, once per person. */
export function keepMentionsInText(text: string, mentions: Mention[]): Mention[] {
  const seen = new Set<string>();
  return mentions.filter((m) => {
    if (!m.uid || !m.name || seen.has(m.uid)) return false;
    if (!text.includes(`@${m.name}`)) return false;
    seen.add(m.uid);
    return true;
  });
}

export type MentionSegment = { text: string } | { text: string; mention: Mention };

/** Splits text into plain parts and "@Name" parts for the given tags (longest names first). */
export function splitMentions(text: string, mentions: Mention[] | undefined | null): MentionSegment[] {
  const list = (mentions || []).filter((m) => m.uid && m.name);
  if (!text || list.length === 0) return [{ text }];
  const byName = new Map(list.map((m) => [m.name, m]));
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`@(${escaped.join('|')})`, 'g');
  const out: MentionSegment[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], mention: byName.get(m[1])! });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/**
 * Prefix variants to search display names with. Firestore range queries are
 * case-sensitive, so "ada" also tries "Ada" and "ADA".
 */
export function nameSearchPrefixes(query: string): string[] {
  const q = query.trim();
  if (!q) return [];
  const title = q.replace(/(^|\s)(\S)/g, (_, s, c) => s + c.toUpperCase());
  return [...new Set([q, q[0].toUpperCase() + q.slice(1), title, q.toLowerCase()])];
}
