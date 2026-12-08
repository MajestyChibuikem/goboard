import { describe, it, expect } from 'vitest';
import { injectPage, escapeHtml, safeJsonLd, excerpt } from '../../api/_lib/renderShell';

const SHELL = `<!DOCTYPE html><html><head>
    <title>GoBoard | GoUni Student Showcase</title>
    <meta name="description" content="default" />
    <!--seo:start-->
    <meta property="og:title" content="default" />
    <!--seo:end-->
  </head><body><div id="loading-screen"></div><div id="root"></div><script type="module" src="/assets/index.js"></script></body></html>`;

describe('injectPage', () => {
  const html = injectPage(SHELL, {
    title: 'Ada <Lovelace> · GoBoard',
    description: 'Builds "engines" & things',
    canonical: 'https://goboard.test/u/ada',
    image: 'https://img.test/a.png',
    ogType: 'profile',
    jsonLd: { '@type': 'Person', name: '</script><script>alert(1)</script>' },
    bodyHtml: '<main><h1>Ada</h1><p>costs $5 and $&</p></main>',
  });

  it('sets title and description, escaped', () => {
    expect(html).toContain('<title>Ada &lt;Lovelace&gt; · GoBoard</title>');
    expect(html).toContain('<meta name="description" content="Builds &quot;engines&quot; &amp; things" />');
  });

  it('replaces the default share tags instead of duplicating them', () => {
    expect(html).not.toContain('content="default"');
    expect(html.match(/og:title/g)).toHaveLength(1);
    expect(html).toContain('<meta property="og:type" content="profile" />');
    expect(html).toContain('<meta property="og:image" content="https://img.test/a.png" />');
    expect(html).toContain('<link rel="canonical" href="https://goboard.test/u/ada" />');
    expect(html).toContain('summary_large_image');
  });

  it('cannot be broken out of via JSON-LD', () => {
    expect(html).not.toContain('</script><script>alert(1)');
    expect(html).toContain('\\u003c/script\\u003e');
  });

  it('puts readable content inside #root, keeping $ sequences literal', () => {
    expect(html).toContain('<div id="root"><main><h1>Ada</h1><p>costs $5 and $&</p></main></div>');
    expect(html).toContain('<script type="module" src="/assets/index.js"></script>');
  });

  it('adds noindex when asked and works without seo markers', () => {
    const plain = SHELL.replace(/<!--seo:start-->[\s\S]*?<!--seo:end-->/, '');
    const out = injectPage(plain, { title: 't', description: 'd', canonical: 'https://x.test/', bodyHtml: '', noindex: true });
    expect(out).toContain('<meta name="robots" content="noindex" />');
    expect(out).toMatch(/og:title[\s\S]*<\/head>/);
  });
});

describe('helpers', () => {
  it('escapes html', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });
  it('makes JSON-LD safe', () => {
    expect(safeJsonLd({ a: '<b>&' })).toBe('{"a":"\\u003cb\\u003e\\u0026"}');
  });
  it('excerpts at a word boundary and strips markdown noise', () => {
    expect(excerpt('# Hello   **world**', 50)).toBe('Hello world');
    const e = excerpt('one two three four five six seven', 15);
    expect(e.endsWith('…')).toBe(true);
    expect(e.length).toBeLessThanOrEqual(15);
  });
});
