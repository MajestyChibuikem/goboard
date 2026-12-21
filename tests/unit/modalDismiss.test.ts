import { describe, it, expect, vi } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { closeOnBackdrop } from '../../utils/closeOnBackdrop';

// Every pop-up window closes on Esc and on a click outside it.

const backdrop = {} as EventTarget;
const insideTheWindow = {} as EventTarget;
const press = (handlers: ReturnType<typeof closeOnBackdrop>, down: EventTarget, up: EventTarget) => {
  handlers.onPointerDown({ target: down, currentTarget: backdrop } as any);
  handlers.onClick({ target: up, currentTarget: backdrop } as any);
};

describe('closeOnBackdrop', () => {
  it('closes on a click on the backdrop', () => {
    const close = vi.fn();
    press(closeOnBackdrop(close), backdrop, backdrop);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('stays open for a click inside the window', () => {
    const close = vi.fn();
    press(closeOnBackdrop(close), insideTheWindow, insideTheWindow);
    expect(close).not.toHaveBeenCalled();
  });

  it('stays open when a press starts inside (say, selecting text) and ends on the backdrop', () => {
    const close = vi.fn();
    press(closeOnBackdrop(close), insideTheWindow, backdrop);
    expect(close).not.toHaveBeenCalled();
  });
});

// The source check: a full-screen, centred overlay is a modal window.
const ROOT = join(__dirname, '../..');
function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith('.tsx') ? [path] : [];
  });
}
const files = [...tsxFiles(join(ROOT, 'components')), ...tsxFiles(join(ROOT, 'pages')), join(ROOT, 'App.tsx')];

// Modals whose Esc handling lives in a hook next to them.
const ESC_IN_HOOK: Record<string, string> = {
  'components/CampaignHubModal.tsx': 'components/campaignHub/useCampaignHub.ts',
  'components/profile/CustomizeProfileModal.tsx': 'components/profile/useProfileStyle.ts',
  'components/profile/EditNameModal.tsx': 'components/profile/useDisplayNameEdit.ts',
  'components/AdminQueue.tsx': 'components/admin/useLightbox.ts',
};

const modals = files.flatMap((file) => {
  const lines = readFileSync(file, 'utf8').split('\n');
  return lines.flatMap((line, i) =>
    /className="[^"]*\bfixed inset-0\b[^"]*\bitems-center\b[^"]*\bjustify-center\b/.test(line)
      ? [{ file: file.slice(ROOT.length + 1), line: i + 1, lines }]
      : []
  );
});

describe('every modal window', () => {
  it('found the modals', () => {
    expect(modals.length).toBeGreaterThan(15);
  });

  it.each(modals.map((m) => [`${m.file}:${m.line}`, m] as const))('%s closes on a click outside', (_, m) => {
    // The overlay's own tag, or a backdrop element just inside it, closes the window.
    const tagFrom = (start: number) => {
      const out: string[] = [];
      for (let i = start; i < m.lines.length && out.length < 12; i++) {
        out.push(m.lines[i]);
        if (/>\s*$/.test(m.lines[i])) break;
      }
      return out.join('\n');
    };
    // The tag can start a few lines above the className (motion.div with animation props).
    let start = m.line - 1;
    while (start > 0 && !/<[A-Za-z.]+\s*$|<[A-Za-z.]+\s/.test(m.lines[start])) start--;
    const ownTag = tagFrom(start);
    const backdropTags = m.lines
      .slice(m.line, m.line + 10)
      .map((l, i) => (/\binset-0\b/.test(l) ? tagFrom(m.line + i) : ''))
      .join('\n');
    expect(`${ownTag}\n${backdropTags}`).toMatch(/closeOnBackdrop\(|onClick=\{/);
  });

  it.each(modals.map((m) => [`${m.file}:${m.line}`, m] as const))('%s closes on Esc', (_, m) => {
    const hook = ESC_IN_HOOK[m.file];
    const source = hook ? readFileSync(join(ROOT, hook), 'utf8') : m.lines.join('\n');
    expect(source).toContain('useEscapeKey(');
  });
});
