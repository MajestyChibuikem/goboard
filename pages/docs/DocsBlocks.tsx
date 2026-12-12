import React, { useState } from 'react';
import {
  Check,
  Copy,
  ChevronRight,
  ChevronLeft,
  Terminal,
  CheckCircle2,
  AlertTriangle,
  Info,
  Lightbulb,
  Link2,
} from 'lucide-react';
import { DOC_SECTIONS, type DocSection } from './docSections';

// The pieces every docs chapter is built from (moved out of DocsPage.tsx).
export const CodeSnippet: React.FC<{ code: string; language?: string; title?: string }> = ({
  code,
  language = 'bash',
  title,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-4 rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-100">
      {title && (
        <div className="flex items-center justify-between px-4 py-2 border-b border-neutral-800 bg-neutral-900/70 text-xs text-neutral-400 font-mono">
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-neutral-500" />
            <span>{title}</span>
          </div>
          <span className="text-[10px] uppercase font-semibold tracking-wider text-neutral-500">
            {language}
          </span>
        </div>
      )}
      <div className="relative p-4 font-mono text-[12.5px] leading-relaxed overflow-x-auto">
        <button
          type="button"
          onClick={handleCopy}
          className="absolute right-3 top-3 p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer"
          title="Copy code"
          aria-label="Copy code"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        <pre className="pr-10 text-neutral-200">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
};

export const Callout: React.FC<{
  type?: 'tip' | 'note' | 'warning' | 'important';
  title?: string;
  children: React.ReactNode;
}> = ({ type = 'note', title, children }) => {
  const styles = {
    tip: {
      border: 'border-emerald-200/80 dark:border-emerald-900/60',
      bg: 'bg-emerald-50/50 dark:bg-emerald-950/20',
      text: 'text-neutral-800 dark:text-neutral-200',
      titleColor: 'text-emerald-800 dark:text-emerald-300',
      icon: <Lightbulb className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
      defaultTitle: 'Tip',
    },
    note: {
      border: 'border-neutral-200 dark:border-neutral-800',
      bg: 'bg-neutral-50 dark:bg-neutral-950/60',
      text: 'text-neutral-700 dark:text-neutral-300',
      titleColor: 'text-neutral-900 dark:text-neutral-100',
      icon: <Info className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />,
      defaultTitle: 'Note',
    },
    warning: {
      border: 'border-amber-200/80 dark:border-amber-900/60',
      bg: 'bg-amber-50/50 dark:bg-amber-950/20',
      text: 'text-neutral-800 dark:text-neutral-200',
      titleColor: 'text-amber-800 dark:text-amber-300',
      icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
      defaultTitle: 'Warning',
    },
    important: {
      border: 'border-neutral-300 dark:border-neutral-700',
      bg: 'bg-neutral-100/70 dark:bg-neutral-800/40',
      text: 'text-neutral-800 dark:text-neutral-200',
      titleColor: 'text-neutral-900 dark:text-white',
      icon: <CheckCircle2 className="w-4 h-4 text-neutral-700 dark:text-neutral-300 shrink-0" />,
      defaultTitle: 'Important',
    },
  }[type];

  return (
    <div className={`my-5 rounded-xl p-4 border ${styles.border} ${styles.bg} ${styles.text}`}>
      <div className="flex items-center gap-2 mb-1.5 font-semibold text-xs uppercase tracking-wider">
        {styles.icon}
        <span className={styles.titleColor}>{title || styles.defaultTitle}</span>
      </div>
      <div className="text-[13px] leading-relaxed">{children}</div>
    </div>
  );
};

export interface ChapterShellProps {
  section: DocSection;
  prevSection?: DocSection;
  nextSection?: DocSection;
  onSelectSection: (id: string) => void;
  children: React.ReactNode;
}

export const ChapterShell: React.FC<ChapterShellProps> = ({
  section,
  prevSection,
  nextSection,
  onSelectSection,
  children,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyChapterLink = () => {
    const url = `${window.location.origin}${window.location.pathname}#${section.id}`;
    navigator.clipboard.writeText(url);
    window.history.replaceState(null, '', `#${section.id}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const scrollToSubHeading = (subId: string) => {
    const el = document.getElementById(subId);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  return (
    <section
      id={section.id}
      className="scroll-mt-24 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 overflow-hidden shadow-2xs"
    >
      {/* Top Meta Bar */}
      <div className="px-6 sm:px-8 py-3.5 border-b border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/50 dark:bg-neutral-950/30 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-neutral-400 dark:text-neutral-500">{section.icon}</span>
          <span className="font-mono font-semibold text-neutral-400 dark:text-neutral-500">
            {section.number} / {DOC_SECTIONS.length}
          </span>
          <span className="text-neutral-300 dark:text-neutral-700">·</span>
          <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-neutral-500 dark:text-neutral-400">
            {section.category}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopyChapterLink}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          title="Copy direct link to this chapter"
        >
          {copiedLink ? (
            <>
              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400">Link copied</span>
            </>
          ) : (
            <>
              <Link2 className="w-3 h-3" />
              <span>#{section.id}</span>
            </>
          )}
        </button>
      </div>

      {/* Main Content Area */}
      <div className="p-6 sm:p-8">
        <div className="mb-6">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white mb-2">
            {section.title}
          </h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
            {section.summary}
          </p>
        </div>

        {/* Optional "On this page" mini TOC for long chapters */}
        {section.subHeadings && section.subHeadings.length > 0 && (
          <div className="mb-6 p-3.5 rounded-xl bg-neutral-50/80 dark:bg-neutral-950/50 border border-neutral-200/70 dark:border-neutral-800/80 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider font-semibold text-neutral-400 dark:text-neutral-500 mr-1">
              In this chapter:
            </span>
            {section.subHeadings.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => scrollToSubHeading(sub.id)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors cursor-pointer"
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        <div className="text-[13.5px] text-neutral-700 dark:text-neutral-300 leading-relaxed space-y-5">
          {children}
        </div>

        {/* Previous / Next Chapter Footer */}
        <div className="mt-8 pt-5 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-4">
          {prevSection ? (
            <button
              type="button"
              onClick={() => onSelectSection(prevSection.id)}
              className="group flex items-center gap-2.5 text-left py-1.5 px-3 -ml-3 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors cursor-pointer max-w-[48%]"
            >
              <ChevronLeft className="w-4 h-4 text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white shrink-0 transition-transform group-hover:-translate-x-0.5" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                  Previous · {prevSection.number}
                </div>
                <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 group-hover:text-neutral-900 dark:group-hover:text-white truncate">
                  {prevSection.title}
                </div>
              </div>
            </button>
          ) : (
            <div />
          )}

          {nextSection ? (
            <button
              type="button"
              onClick={() => onSelectSection(nextSection.id)}
              className="group flex items-center gap-2.5 text-right py-1.5 px-3 -mr-3 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors cursor-pointer max-w-[48%] ml-auto"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                  Next · {nextSection.number}
                </div>
                <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 group-hover:text-neutral-900 dark:group-hover:text-white truncate">
                  {nextSection.title}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white shrink-0 transition-transform group-hover:translate-x-0.5" />
            </button>
          ) : (
            <div />
          )}
        </div>
      </div>
    </section>
  );
};
