import { describe, it, expect } from 'vitest';
import {
  renderProfilePage,
  renderProjectPage,
  renderWritingPage,
  renderFallbackPage,
  renderLitClubComingSoonPage,
} from '../../api/_lib/pageRenderers';
import { buildSitemapXml } from '../../api/_lib/sitemap';

const ORIGIN = 'https://goboard.test';

describe('renderProfilePage', () => {
  const page = renderProfilePage(
    ORIGIN,
    {
      uid: 'u1',
      handle: 'ada',
      displayName: 'Ada <script>',
      bio: 'Builds things',
      department: 'Computer Science',
      academicLevel: '300 Level',
      xp: 1200,
      rank: 'Campus Legend',
      githubUsername: 'ada-gh',
      completedQuestTitles: ['Baby Steps'],
    },
    [{ id: 'p1', slug: 'engine', title: 'Engine', category: 'Web', techStack: ['TypeScript'] }],
    [{ id: 'w1', title: 'Poem', genre: 'poem' }]
  );

  it('uses the handle URL as canonical and escapes user text', () => {
    expect(page.canonical).toBe('https://goboard.test/u/ada');
    expect(page.title).toBe('Ada <script> (@ada) · GoBoard');
    expect(page.bodyHtml).toContain('Ada &lt;script&gt;');
    expect(page.bodyHtml).not.toContain('<script>');
  });

  it('lists projects, writing, quests and GitHub', () => {
    expect(page.bodyHtml).toContain('href="https://goboard.test/project/engine"');
    expect(page.bodyHtml).toContain('href="https://goboard.test/writing/w1"');
    expect(page.bodyHtml).toContain('Baby Steps');
    expect(page.bodyHtml).toContain('https://github.com/ada-gh');
    expect((page.jsonLd as any).mainEntity['@type']).toBe('Person');
  });

  it('falls back to the uid when there is no handle', () => {
    const p = renderProfilePage(ORIGIN, { uid: 'u2' }, [], []);
    expect(p.canonical).toBe('https://goboard.test/u/u2');
    expect(p.bodyHtml).toContain('No approved projects yet.');
  });
});

describe('renderProjectPage', () => {
  it('links the repo and author, and drops non-http links', () => {
    const page = renderProjectPage(
      ORIGIN,
      {
        id: 'p1',
        slug: 'engine',
        title: 'Engine',
        description: 'Line one\nLine two',
        repoUrl: 'https://github.com/ada/engine',
        demoUrl: 'javascript:alert(1)',
        techStack: ['Go'],
      },
      { uid: 'u1', handle: 'ada', displayName: 'Ada' }
    );
    expect(page.bodyHtml).toContain('href="https://github.com/ada/engine"');
    expect(page.bodyHtml).not.toContain('javascript:');
    expect(page.bodyHtml).toContain('href="https://goboard.test/u/ada"');
    expect(page.bodyHtml).toContain('Line one<br />Line two');
    expect((page.jsonLd as any)['@type']).toBe('SoftwareSourceCode');
    expect((page.jsonLd as any).codeRepository).toBe('https://github.com/ada/engine');
  });
});

describe('renderWritingPage', () => {
  it('renders the full text in paragraphs', () => {
    const page = renderWritingPage(ORIGIN, { id: 'w1', title: 'Rain', body: 'First para.\n\nSecond para.' }, null);
    expect(page.bodyHtml).toContain('<p>First para.</p>');
    expect(page.bodyHtml).toContain('<p>Second para.</p>');
    expect(page.description).toBe('First para. Second para.');
  });
});

describe('renderFallbackPage', () => {
  it('is noindex with no content', () => {
    const page = renderFallbackPage(ORIGIN, '/project/secret');
    expect(page.noindex).toBe(true);
    expect(page.bodyHtml).toBe('');
  });
});

describe('buildSitemapXml', () => {
  it('escapes, dedupes and trims dates', () => {
    const xml = buildSitemapXml([
      { loc: 'https://x.test/a?b=1&c=2', lastmod: '2026-12-08T10:00:00.000Z', priority: 0.8 },
      { loc: 'https://x.test/a?b=1&c=2' },
    ]);
    expect(xml.match(/<url>/g)).toHaveLength(1);
    expect(xml).toContain('<loc>https://x.test/a?b=1&amp;c=2</loc>');
    expect(xml).toContain('<lastmod>2026-12-08</lastmod>');
    expect(xml).toContain('<priority>0.8</priority>');
  });
});

describe('renderLitClubComingSoonPage', () => {
  it('shows no writing content and stays out of search results', () => {
    const page = renderLitClubComingSoonPage('https://goboard.test');
    expect(page.noindex).toBe(true);
    expect(page.title).toContain('coming soon');
    expect(page.bodyHtml).toContain('Lit Club is coming soon');
    expect(page.bodyHtml).not.toContain('/writing/');
    expect(page.canonical).toBe('https://goboard.test/lit-club');
  });
});
