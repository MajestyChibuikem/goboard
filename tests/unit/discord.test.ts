import { describe, it, expect, vi, afterEach } from 'vitest';
import { buildDiscordMessage, escapeDiscord, isDiscordWebhookUrl, postToDiscord, postToProjectThread, projectThreadName } from '../../api/_lib/discord';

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

describe('project forum threads', () => {
  const FORUM = 'https://discord.com/api/webhooks/555/forum';
  const update = { kind: 'project_update' as const, title: 'Script Runner', projectId: 'p1', content: 'Added a CLI', milestone: null };
  const intro = { kind: 'project_approved' as const, title: 'Script Runner', projectId: 'p1', author: 'Ada' };

  // A tiny stand-in for the Firestore admin db
  const fakeDb = (initial?: Record<string, unknown>) => {
    const store: Record<string, any> = initial ? { p1: initial } : {};
    return {
      store,
      collection: () => ({
        doc: (id: string) => ({
          get: async () => ({ exists: id in store, data: () => store[id] }),
          set: async (data: any) => { store[id] = { ...(store[id] || {}), ...data }; },
        }),
      }),
    };
  };

  it('keeps thread names within Discord\'s 100 characters', () => {
    expect(projectThreadName('  My   App ')).toBe('My App');
    expect(projectThreadName('x'.repeat(150))).toHaveLength(100);
    expect(projectThreadName('')).toBe('Untitled project');
  });

  it('builds an update card, with a milestone title when there is one', () => {
    const plain = buildDiscordMessage(update) as any;
    expect(plain.embeds[0].title).toBe('📝 New update');
    expect(plain.embeds[0].url).toContain('/project/p1');
    const milestone = buildDiscordMessage({ ...update, milestone: 'MVP Ready' }) as any;
    expect(milestone.embeds[0].title).toContain('MVP Ready');
  });

  it('builds a comment card that says what it is on, without pinging or linking the commenter', () => {
    const msg = buildDiscordMessage({
      kind: 'project_comment',
      title: 'Script Runner',
      projectId: 'p1',
      author: 'Ada',
      content: 'Nice @everyone',
      context: 'commented on commit abc1234',
    }) as any;
    expect(msg.embeds[0].title).toBe('💬 Ada commented on commit abc1234');
    expect(msg.embeds[0].description).not.toContain('@everyone');
    expect(msg.embeds[0].url).toContain('/project/p1');
    expect(msg.allowed_mentions).toEqual({ parse: [] });
    const plain = buildDiscordMessage({ kind: 'project_comment', title: 'T', projectId: 'p1', author: 'Swift Falcon', content: 'hi' }) as any;
    expect(plain.embeds[0].title).toBe('💬 Swift Falcon commented');
  });

  it('does nothing and reports false without the forum webhook', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('DISCORD_PROJECT_SUBMISSIONS', '');
    expect(await postToProjectThread(fakeDb(), update)).toBe('no-forum-webhook');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('opens a thread on first post, with the project intro, and remembers it', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ channel_id: 'thread-9' }) });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('DISCORD_PROJECT_SUBMISSIONS', FORUM);
    const db = fakeDb();
    expect(await postToProjectThread(db, update, intro)).toBe('created-thread');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${FORUM}?wait=true`);
    const body = JSON.parse(init.body);
    expect(body.thread_name).toBe('Script Runner');
    expect(body.embeds).toHaveLength(2);
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(db.store.p1.threadId).toBe('thread-9');
  });

  it('posts into the existing thread', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('DISCORD_PROJECT_SUBMISSIONS', FORUM);
    await postToProjectThread(fakeDb({ threadId: 't1' }), update, intro);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${FORUM}?wait=true&thread_id=t1`);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).thread_name).toBeUndefined();
  });

  it('starts a new thread when the old one was deleted', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ channel_id: 't2' }) });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('DISCORD_PROJECT_SUBMISSIONS', FORUM);
    const db = fakeDb({ threadId: 't1' });
    await postToProjectThread(db, update, intro);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(db.store.p1.threadId).toBe('t2');
  });

  it("reports Discord's rejection, e.g. a forum that requires tags", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400, text: async () => '{"message":"A tag is required"}' }));
    vi.stubEnv('DISCORD_PROJECT_SUBMISSIONS', FORUM);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await postToProjectThread(fakeDb(), update)).toBe('discord-rejected-400');
    expect(String(warn.mock.calls[0])).toContain('A tag is required');
    warn.mockRestore();
  });

  it('accepts the webhook URL with stray spaces around it', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ channel_id: 't' }) });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('DISCORD_PROJECT_SUBMISSIONS', `  ${FORUM}\n`);
    expect(await postToProjectThread(fakeDb(), update)).toBe('created-thread');
  });

  it('never throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
    vi.stubEnv('DISCORD_PROJECT_SUBMISSIONS', FORUM);
    await expect(postToProjectThread(fakeDb(), update)).resolves.toBe('failed');
  });
});
