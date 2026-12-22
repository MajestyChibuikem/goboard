import { describe, it, expect, vi } from 'vitest';
import { backfillGlances, type BackfillDeps, type BackfillOptions } from '../../scripts/backfill-glance';
import type { ProjectGlance } from '../../shared/projectGlance';

type Project = Record<string, any> & { id: string };

/** Just enough of Firestore for the backfill: projects filtered by approvalStatus. */
function fakeDb(projects: Project[]) {
  return {
    collection: (name: string) => {
      expect(name).toBe('projects');
      return {
        where: (field: string, op: string, value: unknown) => ({
          get: async () => ({
            docs: projects
              .filter((p) => op === '==' && p[field] === value)
              .map(({ id, ...data }) => ({ id, data: () => data })),
          }),
        }),
      };
    },
  };
}

const glanceFor = (hash: string, summary = 'A shop builder for small sellers.'): ProjectGlance => ({
  summary,
  builtWith: 'React and Node.',
  highlights: [],
  contentHash: hash,
  model: 'm',
  provider: 'groq',
  generatedAt: '2026-12-21T00:00:00.000Z',
});

function setup(projects: Project[], saved: Record<string, ProjectGlance> = {}, overrides: Partial<BackfillDeps> = {}) {
  const lines: string[] = [];
  const deps: BackfillDeps = {
    readSavedGlance: vi.fn(async (_db, id: string) => saved[id] ?? null),
    createGlance: vi.fn(async (_db, id: string, project) => ({ glance: glanceFor(`hash:${project.title}`), saved: true })),
    contentHash: (project) => `hash:${project.title}`,
    log: (line) => lines.push(line),
    sleep: vi.fn(async () => {}),
    ...overrides,
  };
  return { db: fakeDb(projects), deps, lines };
}

const opts = (o: Partial<BackfillOptions> = {}): BackfillOptions => ({ dryRun: false, limit: Infinity, delayMs: 3000, ...o });

const approved = (id: string, title: string, extra: Record<string, any> = {}): Project => ({
  id,
  title,
  slug: title.toLowerCase(),
  approvalStatus: 'approved',
  ...extra,
});

describe('backfillGlances', () => {
  it('writes a summary for public projects that have none, and skips up-to-date ones', async () => {
    const { db, deps, lines } = setup(
      [approved('a', 'BuyTree'), approved('b', 'Tetris')],
      { b: glanceFor('hash:Tetris') },
    );
    const result = await backfillGlances(db, opts(), deps);

    expect(result).toEqual({ checked: 2, written: 1, upToDate: 1, failed: 0 });
    expect(deps.createGlance).toHaveBeenCalledTimes(1);
    expect(deps.createGlance).toHaveBeenCalledWith(db, 'a', expect.objectContaining({ title: 'BuyTree' }));
    expect(lines[0]).toContain('wrote  BuyTree [a]  (missing)');
  });

  it('rewrites a summary that is out of date after an edit', async () => {
    const { db, deps, lines } = setup([approved('a', 'BuyTree')], { a: glanceFor('hash:old version') });
    const result = await backfillGlances(db, opts(), deps);
    expect(result.written).toBe(1);
    expect(lines[0]).toContain('(out of date)');
  });

  it('leaves out pending, rejected and suspended projects', async () => {
    const { db, deps } = setup([
      approved('a', 'Live'),
      { id: 'b', title: 'Waiting', approvalStatus: 'pending' },
      { id: 'c', title: 'Rejected', approvalStatus: 'rejected' },
      approved('d', 'Suspended', { isSuspended: true }),
    ]);
    const result = await backfillGlances(db, opts(), deps);
    expect(result.checked).toBe(1);
    expect(deps.createGlance).toHaveBeenCalledTimes(1);
    expect(deps.createGlance).toHaveBeenCalledWith(db, 'a', expect.anything());
  });

  it('a dry run lists what it would write without calling the AI', async () => {
    const { db, deps, lines } = setup([approved('a', 'BuyTree'), approved('b', 'Tetris')]);
    const result = await backfillGlances(db, opts({ dryRun: true }), deps);
    expect(result.written).toBe(2);
    expect(deps.createGlance).not.toHaveBeenCalled();
    expect(deps.sleep).not.toHaveBeenCalled();
    expect(lines).toEqual(['  would write  BuyTree [a]  (missing)', '  would write  Tetris [b]  (missing)']);
  });

  it('--only picks one project by id or by slug', async () => {
    const projects = [approved('a', 'BuyTree'), approved('b', 'Tetris')];
    const byId = setup(projects);
    expect((await backfillGlances(byId.db, opts({ only: 'b' }), byId.deps)).checked).toBe(1);
    expect(byId.deps.createGlance).toHaveBeenCalledWith(byId.db, 'b', expect.anything());

    const bySlug = setup(projects);
    expect((await backfillGlances(bySlug.db, opts({ only: 'buytree' }), bySlug.deps)).checked).toBe(1);
    expect(bySlug.deps.createGlance).toHaveBeenCalledWith(bySlug.db, 'a', expect.anything());
  });

  it('stops at --limit', async () => {
    const { db, deps, lines } = setup([approved('a', 'One'), approved('b', 'Two'), approved('c', 'Three')]);
    const result = await backfillGlances(db, opts({ limit: 2 }), deps);
    expect(result.written).toBe(2);
    expect(deps.createGlance).toHaveBeenCalledTimes(2);
    expect(lines.at(-1)).toBe('Stopped after 2 (--limit).');
  });

  it('pauses between AI calls, not before the first', async () => {
    const { db, deps } = setup([approved('a', 'One'), approved('b', 'Two'), approved('c', 'Three')]);
    await backfillGlances(db, opts({ delayMs: 1500 }), deps);
    expect(deps.sleep).toHaveBeenCalledTimes(2);
    expect(deps.sleep).toHaveBeenCalledWith(1500);
  });

  it('keeps going after a failure and counts it, including a summary that could not be saved', async () => {
    const createGlance = vi
      .fn()
      .mockRejectedValueOnce(new Error('model returned an unusable payload'))
      .mockResolvedValueOnce({ glance: glanceFor('hash:Two'), saved: false })
      .mockResolvedValueOnce({ glance: glanceFor('hash:Three'), saved: true });
    const { db, deps, lines } = setup([approved('a', 'One'), approved('b', 'Two'), approved('c', 'Three')], {}, { createGlance });
    const result = await backfillGlances(db, opts(), deps);

    expect(result).toEqual({ checked: 3, written: 1, upToDate: 0, failed: 2 });
    expect(lines[0]).toBe('  FAILED One [a]: model returned an unusable payload');
    expect(lines[1]).toContain('FAILED Two [b]: the summary was written but could not be saved');
    expect(lines[2]).toContain('wrote  Three [c]');
  });

  it('shortens a long summary in the log', async () => {
    const long = 'x'.repeat(200);
    const { db, deps, lines } = setup([approved('a', 'One')], {}, {
      createGlance: async () => ({ glance: glanceFor('hash:One', long), saved: true }),
    });
    await backfillGlances(db, opts(), deps);
    expect(lines[0]).toMatch(/: x{80}…$/);
  });
});
