import { describe, it, expect } from 'vitest';
import { parseMarkdown, parseInline, safeHref } from '../../shared/simpleMarkdown';

describe('parseMarkdown', () => {
  it('parses headings, paragraphs, lists and rules', () => {
    const blocks = parseMarkdown('## Brief\n\nLine one\nline two\n\n- a\n- b\n\n1. x\n2. y\n\n---');
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'list', 'list', 'rule']);
    expect(blocks[1]).toEqual({ type: 'paragraph', children: [{ type: 'text', text: 'Line one line two' }] });
    expect(blocks[2]).toMatchObject({ type: 'list', ordered: false });
    expect(blocks[3]).toMatchObject({ type: 'list', ordered: true });
  });

  it('parses inline bold, italic, code and links', () => {
    expect(parseInline('**Bold** and *it* `x` [site](https://a.b)')).toEqual([
      { type: 'strong', children: [{ type: 'text', text: 'Bold' }] },
      { type: 'text', text: ' and ' },
      { type: 'em', children: [{ type: 'text', text: 'it' }] },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'x' },
      { type: 'text', text: ' ' },
      { type: 'link', href: 'https://a.b', children: [{ type: 'text', text: 'site' }] },
    ]);
  });

  it('drops unsafe links but keeps their text', () => {
    expect(parseInline('[click](javascript:alert(1))')).toEqual([{ type: 'text', text: 'click' }, { type: 'text', text: ')' }]);
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('//evil.com')).toBeNull();
    expect(safeHref('/docs')).toBe('/docs');
  });

  it('keeps HTML as plain text', () => {
    expect(parseMarkdown('<img src=x onerror=alert(1)>')).toEqual([
      { type: 'paragraph', children: [{ type: 'text', text: '<img src=x onerror=alert(1)>' }] },
    ]);
  });
});
