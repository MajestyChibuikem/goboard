import React, { useMemo } from 'react';
import { parseMarkdown, type Inline } from '../shared/simpleMarkdown';

function renderInline(nodes: Inline[], keyPrefix: string): React.ReactNode[] {
  return nodes.map((n, i) => {
    const key = `${keyPrefix}-${i}`;
    switch (n.type) {
      case 'text':
        return <React.Fragment key={key}>{n.text}</React.Fragment>;
      case 'strong':
        return (
          <strong key={key} className="font-semibold text-neutral-900 dark:text-white">
            {renderInline(n.children, key)}
          </strong>
        );
      case 'em':
        return <em key={key}>{renderInline(n.children, key)}</em>;
      case 'code':
        return (
          <code key={key} className="font-mono text-[0.9em] px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">
            {n.text}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={n.href}
            target={n.href.startsWith('/') ? undefined : '_blank'}
            rel="noopener noreferrer"
            className="underline underline-offset-2 text-gouni-primary dark:text-blue-300 hover:opacity-80"
          >
            {renderInline(n.children, key)}
          </a>
        );
    }
  });
}

/** Renders admin-written Markdown (see shared/simpleMarkdown.ts) as plain React elements. */
export const SimpleMarkdown: React.FC<{ source: string; className?: string }> = ({ source, className = '' }) => {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return (
    <div className={`space-y-3 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300 ${className}`}>
      {blocks.map((b, i) => {
        const key = `b${i}`;
        switch (b.type) {
          case 'heading': {
            const cls =
              b.level === 1
                ? 'text-xl font-bold text-neutral-900 dark:text-white'
                : b.level === 2
                ? 'text-base font-bold text-neutral-900 dark:text-white pt-1'
                : 'text-sm font-semibold text-neutral-900 dark:text-white';
            const Tag = (`h${b.level + 2}` as unknown) as keyof React.JSX.IntrinsicElements;
            return (
              <Tag key={key} className={cls}>
                {renderInline(b.children, key)}
              </Tag>
            );
          }
          case 'paragraph':
            return <p key={key}>{renderInline(b.children, key)}</p>;
          case 'list': {
            const ListTag = b.ordered ? 'ol' : 'ul';
            return (
              <ListTag key={key} className={`pl-5 space-y-1 ${b.ordered ? 'list-decimal' : 'list-disc'}`}>
                {b.items.map((item, j) => (
                  <li key={`${key}-${j}`}>{renderInline(item, `${key}-${j}`)}</li>
                ))}
              </ListTag>
            );
          }
          case 'rule':
            return <hr key={key} className="border-neutral-200 dark:border-neutral-800" />;
        }
      })}
    </div>
  );
};
