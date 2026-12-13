import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// What a project page calls when it opens: it must only ever ask for the saved insight.
vi.mock('../../services/firebase', () => ({ auth: { currentUser: null } }));

import { getSavedProjectInsight } from '../../services/geminiService';

const fetchMock = vi.fn();

function answer(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce({ ok: status < 400, status, json: async () => body });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getSavedProjectInsight', () => {
  it('asks only for the saved insight, never a new one', async () => {
    answer(200, { saved: false });
    await getSavedProjectInsight({ id: 'p1' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ projectId: 'p1', peek: true });
  });

  it('returns null when nothing has been written yet', async () => {
    answer(200, { saved: false });
    expect(await getSavedProjectInsight({ id: 'p1' })).toBeNull();
  });

  it('returns the saved insight, including whether it is stale', async () => {
    const saved = { review: 'R', impact: 'I', suggestion: 'S', generatedAt: '2026-12-01T09:00:00.000Z', stale: true };
    answer(200, saved);
    expect(await getSavedProjectInsight({ id: 'p1' })).toEqual(saved);
  });

  it('treats an incomplete answer as "nothing saved"', async () => {
    answer(200, { review: 'R' });
    expect(await getSavedProjectInsight({ id: 'p1' })).toBeNull();
  });

  it('throws on a server error, so the page can ignore it quietly', async () => {
    answer(404, { error: 'Project not found.' });
    await expect(getSavedProjectInsight({ id: 'p1' })).rejects.toThrow('Project not found.');
  });
});
