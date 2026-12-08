// Posts GoBoard news to a Discord channel through an incoming webhook.
//
// Set DISCORD_WEBHOOK_URL in Vercel (Server Settings → Integrations → Webhooks in
// Discord gives you one). Without it every call is a no-op. Optionally set
// DISCORD_ANNOUNCEMENTS_WEBHOOK_URL to send campaign news to a separate channel.
//
// Posting never throws and never takes longer than a few seconds, so it can't break
// the XP event, quest check or admin action that triggered it.

export const SITE_URL = (process.env.PUBLIC_SITE_URL || 'https://goboard-psi.vercel.app').replace(/\/+$/, '');

export type DiscordEvent =
  | { kind: 'project_approved'; title: string; slug?: string | null; projectId: string; author: string; authorHandle?: string | null; description?: string }
  | { kind: 'quest_completed'; questTitle: string; xp: number; student: string; handle?: string | null }
  | { kind: 'badges_earned'; badges: string[]; student: string; handle?: string | null }
  | { kind: 'campaign'; phase: 'open' | 'judging' | 'closed'; title: string; tagline?: string; closesAt?: string | null };

const COLORS = { project: 0x10b981, quest: 0x3b82f6, badge: 0xf59e0b, campaign: 0x8b5cf6 };

/** Stops names and titles from being read as Discord formatting or mentions. */
export function escapeDiscord(text: string, max = 200): string {
  const clean = String(text || '')
    .replace(/[\\*_~`|>#\[\]()]/g, (c) => `\\${c}`)
    .replace(/@/g, '@​')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

const profileUrl = (handle?: string | null) => (handle ? `${SITE_URL}/u/${encodeURIComponent(handle)}` : null);
const who = (name: string, handle?: string | null) => {
  const n = escapeDiscord(name, 80);
  const url = profileUrl(handle);
  return url ? `[${n}](${url})` : n;
};

/** Builds the webhook payload. Pure, so it can be tested without a network. */
export function buildDiscordMessage(event: DiscordEvent): Record<string, unknown> {
  let embed: Record<string, unknown>;
  switch (event.kind) {
    case 'project_approved': {
      const url = `${SITE_URL}/project/${encodeURIComponent(event.slug || event.projectId)}`;
      embed = {
        title: `🚀 New project: ${escapeDiscord(event.title, 120)}`,
        url,
        description: [
          `By ${who(event.author, event.authorHandle)}`,
          event.description ? escapeDiscord(event.description, 280) : null,
        ]
          .filter(Boolean)
          .join('\n\n'),
        color: COLORS.project,
      };
      break;
    }
    case 'quest_completed':
      embed = {
        title: `✅ Quest passed: ${escapeDiscord(event.questTitle, 120)}`,
        description: `${who(event.student, event.handle)} earned +${event.xp} XP.`,
        url: profileUrl(event.handle) || SITE_URL,
        color: COLORS.quest,
      };
      break;
    case 'badges_earned':
      embed = {
        title: `🏅 New badge${event.badges.length === 1 ? '' : 's'}: ${event.badges.map((b) => escapeDiscord(b, 40)).join(', ')}`,
        description: `Earned by ${who(event.student, event.handle)}.`,
        url: profileUrl(event.handle) || SITE_URL,
        color: COLORS.badge,
      };
      break;
    case 'campaign': {
      const heading =
        event.phase === 'open'
          ? `📣 Campaign open: ${escapeDiscord(event.title, 120)}`
          : event.phase === 'judging'
          ? `⚖️ Entries closed, judging started: ${escapeDiscord(event.title, 120)}`
          : `🏆 Campaign ended: ${escapeDiscord(event.title, 120)}. See the winners!`;
      const lines = [event.tagline ? escapeDiscord(event.tagline, 280) : null];
      if (event.phase === 'open' && event.closesAt) {
        const t = Math.floor(new Date(event.closesAt).getTime() / 1000);
        if (Number.isFinite(t)) lines.push(`Entries close <t:${t}:R> (<t:${t}:f>).`);
      }
      embed = { title: heading, description: lines.filter(Boolean).join('\n\n'), url: SITE_URL, color: COLORS.campaign };
      break;
    }
  }
  return {
    username: 'GoBoard',
    embeds: [embed],
    // Never ping anyone, whatever a title or name contains.
    allowed_mentions: { parse: [] },
  };
}

/** Only real Discord webhook URLs are used. */
export function isDiscordWebhookUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return (
      u.protocol === 'https:' &&
      ['discord.com', 'discordapp.com', 'canary.discord.com', 'ptb.discord.com'].includes(u.hostname) &&
      u.pathname.startsWith('/api/webhooks/')
    );
  } catch {
    return false;
  }
}

export async function postToDiscord(event: DiscordEvent): Promise<void> {
  const url =
    event.kind === 'campaign' && isDiscordWebhookUrl(process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL)
      ? process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL
      : process.env.DISCORD_WEBHOOK_URL;
  if (!isDiscordWebhookUrl(url)) return;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildDiscordMessage(event)),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) console.warn('[discord] webhook answered', res.status);
  } catch (err: any) {
    console.warn('[discord] post failed:', err?.message || err);
  }
}
