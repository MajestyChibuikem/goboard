import { describe, it, expect, vi, afterEach } from 'vitest';
import { buildDiscordMessage, escapeDiscord, isDiscordWebhookUrl, postToDiscord } from '../../api/_lib/discord';

const HOOK = 'https://discord.com/api/webhooks/123/abc';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('escapeDiscord', () => {
  it('neutralises formatting and mentions', () => {
    expect(escapeDiscord('**hi** @everyone [x](y)')).toBe('\\*\\*hi\\*\\* @​everyone \\[x\\]\\(y\\)');
  });
  it('trims long text', () => {
    expect(escapeDiscord('a'.repeat(50), 10)).toHaveLength(10);
  });
});

describe('buildDiscordMessage', () => {
  it('never allows pings', () => {
    const msg = buildDiscordMessage({ kind: 'badges_earned', badges: ['Pioneer'], student: '@here Ada', handle: 'ada' });
    expect(msg.allowed_mentions).toEqual({ parse: [] });
    expect(JSON.stringify(msg)).not.toContain('@here');
  });

  it('links projects and authors back to GoBoard', () => {
    const msg: any = buildDiscordMessage({
      kind: 'project_approved',
      title: 'Campus Map',
      slug: 'campus-map',
      projectId: 'p1',
      author: 'Ada',
      authorHandle: 'ada',
    });
    expect(msg.embeds[0].url).toBe('https://goboard-psi.vercel.app/project/campus-map');
    expect(msg.embeds[0].description).toContain('[Ada](https://goboard-psi.vercel.app/u/ada)');
  });

  it('shows the closing time for open campaigns', () => {
    const msg: any = buildDiscordMessage({ kind: 'campaign', phase: 'open', title: 'Break Build', closesAt: '2026-12-31T00:00:00Z' });
    expect(msg.embeds[0].title).toContain('Campaign open');
    expect(msg.embeds[0].description).toContain(`<t:${Date.parse('2026-12-31T00:00:00Z') / 1000}:R>`);
  });
});

describe('postToDiscord', () => {
  it('accepts only Discord webhook URLs', () => {
    expect(isDiscordWebhookUrl(HOOK)).toBe(true);
    expect(isDiscordWebhookUrl('https://evil.example/api/webhooks/1/2')).toBe(false);
    expect(isDiscordWebhookUrl('http://discord.com/api/webhooks/1/2')).toBe(false);
    expect(isDiscordWebhookUrl(undefined)).toBe(false);
  });

  it('does nothing without a webhook', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('DISCORD_WEBHOOK_URL', '');
    await postToDiscord({ kind: 'quest_completed', questTitle: 'Q', xp: 10, student: 'Ada' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts when configured and swallows failures', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('network down'));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('DISCORD_WEBHOOK_URL', HOOK);
    await expect(postToDiscord({ kind: 'quest_completed', questTitle: 'Q', xp: 10, student: 'Ada' })).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(HOOK, expect.objectContaining({ method: 'POST' }));
  });

  it('sends campaign news to the announcements webhook when set', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('DISCORD_WEBHOOK_URL', HOOK);
    vi.stubEnv('DISCORD_ANNOUNCEMENTS_WEBHOOK_URL', 'https://discord.com/api/webhooks/999/news');
    await postToDiscord({ kind: 'campaign', phase: 'closed', title: 'Break Build' });
    expect(fetchMock.mock.calls[0][0]).toBe('https://discord.com/api/webhooks/999/news');
  });
});
