import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { DocsPage } from '../../pages/DocsPage';
import { DOC_SECTIONS } from '../../pages/docs/docSections';

// Every chapter in the list must render once, with its content, when nothing is searched.
describe('DocsPage', () => {
  const html = renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: ['/docs'] }, React.createElement(DocsPage))
  );

  it('renders each of the 19 chapters exactly once', () => {
    expect(DOC_SECTIONS).toHaveLength(19);
    for (const section of DOC_SECTIONS) {
      const count = html.split(`<section id="${section.id}"`).length - 1;
      expect(count, section.id).toBe(1);
    }
  });

  it('includes content from inside the chapters, not just their frames', () => {
    expect(html).toContain('git status');
    expect(html).toContain('Cloud Firestore &amp; Auth');
  });
});
