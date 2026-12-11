import { describe, it, expect, afterEach, vi } from 'vitest';
import { resolveAiProvider, generateStructuredJson } from '../../api/_lib/aiProvider';

const ENV_KEYS = ['AI_PROVIDER', 'GROQ_API_KEY', 'GROQ_MODEL', 'GEMINI_API_KEY', 'GEMINI_MODEL', 'API_KEY'];

function withEnv(env: Record<string, string | undefined>, fn: () => void) {
  const saved: Record<string, string | undefined> = {};
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
    if (env[key] === undefined) delete process.env[key];
    else process.env[key] = env[key];
  }
  try {
    fn();
  } finally {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
}

describe('resolveAiProvider', () => {
  it('returns null when nothing is configured', () => {
    withEnv({}, () => {
      expect(resolveAiProvider()).toBeNull();
    });
  });

  it('prefers Groq when only GROQ_API_KEY is set', () => {
    withEnv({ GROQ_API_KEY: 'groq-key' }, () => {
      const cfg = resolveAiProvider();
      expect(cfg?.name).toBe('groq');
      expect(cfg?.model).toBe('llama-3.3-70b-versatile');
    });
  });

  it('prefers Groq when both keys are set and no explicit choice is made', () => {
    withEnv({ GROQ_API_KEY: 'groq-key', GEMINI_API_KEY: 'gemini-key' }, () => {
      expect(resolveAiProvider()?.name).toBe('groq');
    });
  });

  it('honours AI_PROVIDER=gemini over the Groq default', () => {
    withEnv({ GROQ_API_KEY: 'groq-key', GEMINI_API_KEY: 'gemini-key', AI_PROVIDER: 'gemini' }, () => {
      expect(resolveAiProvider()?.name).toBe('gemini');
    });
  });

  it('falls back to Gemini when only GEMINI_API_KEY is set', () => {
    withEnv({ GEMINI_API_KEY: 'gemini-key' }, () => {
      const cfg = resolveAiProvider();
      expect(cfg?.name).toBe('gemini');
      expect(cfg?.model).toBe('gemini-3-flash-preview');
    });
  });

  it('honours model overrides', () => {
    withEnv({ GROQ_API_KEY: 'k', GROQ_MODEL: 'llama-3.1-8b-instant' }, () => {
      expect(resolveAiProvider()?.model).toBe('llama-3.1-8b-instant');
    });
    withEnv({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-test' }, () => {
      expect(resolveAiProvider()?.model).toBe('gemini-test');
    });
  });

  it('returns null for an explicit provider whose key is missing', () => {
    withEnv({ AI_PROVIDER: 'groq' }, () => {
      expect(resolveAiProvider()).toBeNull();
    });
  });
});

describe('generateStructuredJson via Groq', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of ENV_KEYS) delete process.env[key];
  });

  it('posts an OpenAI-compatible request and returns the content', async () => {
    process.env.GROQ_API_KEY = 'test-groq-key';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"description":"A campus shuttle tracker for GoUni students built with Next.js.","summary":"Shuttle Tracker plots campus shuttle routes in real time."}' } }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const out = await generateStructuredJson({
      prompt: 'Describe this repo',
      jsonSchema: { name: 'project_summary', properties: { description: { type: 'string' }, summary: { type: 'string' } }, required: ['description', 'summary'] },
    });

    expect(JSON.parse(out).description).toContain('shuttle');
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer test-groq-key');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('llama-3.3-70b-versatile');
    expect(body.response_format).toEqual({ type: 'json_object' });
  });

  it('throws a descriptive error when Groq responds with an error status', async () => {
    process.env.GROQ_API_KEY = 'test-groq-key';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => 'rate limited',
    }));

    await expect(
      generateStructuredJson({
        prompt: 'x',
        jsonSchema: { name: 'x', properties: {}, required: [] },
      })
    ).rejects.toThrow(/429/);
  });
});
