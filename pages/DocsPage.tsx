import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  ChevronRight,
  ChevronDown,
  X,
  Bot,
  FileText,
} from 'lucide-react';
import { RANKS } from '../services/utils';
import { usePageTitle } from '../utils/usePageTitle';
import { DOC_SECTIONS } from './docs/docSections';
import { ChapterShell } from './docs/DocsBlocks';
import { OverviewChapter } from './docs/chapters/OverviewChapter';
import { GettingStartedChapter } from './docs/chapters/GettingStartedChapter';
import { ProjectsChapter } from './docs/chapters/ProjectsChapter';
import { XpSystemChapter } from './docs/chapters/XpSystemChapter';
import { LeaderboardChapter } from './docs/chapters/LeaderboardChapter';
import { GitPrimerChapter } from './docs/chapters/GitPrimerChapter';
import { TerminalChapter } from './docs/chapters/TerminalChapter';
import { QuestsGraderChapter } from './docs/chapters/QuestsGraderChapter';
import { PrCollaborationChapter } from './docs/chapters/PrCollaborationChapter';
import { GitCommitsChapter } from './docs/chapters/GitCommitsChapter';
import { CampaignsChapter } from './docs/chapters/CampaignsChapter';
import { GocoinsEconomyChapter } from './docs/chapters/GocoinsEconomyChapter';
import { LitClubChapter } from './docs/chapters/LitClubChapter';
import { LecturersChapter } from './docs/chapters/LecturersChapter';
import { AdminsChapter } from './docs/chapters/AdminsChapter';
import { PrivacyChapter } from './docs/chapters/PrivacyChapter';
import { TechnicalChapter } from './docs/chapters/TechnicalChapter';
import { FaqChapter } from './docs/chapters/FaqChapter';
import { GlossaryChapter } from './docs/chapters/GlossaryChapter';

export const DocsPage: React.FC = () => {
  usePageTitle('Docs');
  const navigate = useNavigate();
  const location = useLocation();
  const [activeSection, setActiveSection] = useState<string>('overview');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
    window.history.replaceState(null, '', `#${id}`);
    const el = document.getElementById(id);
    if (el) {
      const yOffset = -90;
      const y = el.getBoundingClientRect().top + window.scrollY + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  // Support both #section hashes and ?section= query params on mount & location change
  useEffect(() => {
    const hashSection = location.hash ? location.hash.replace(/^#/, '') : '';
    const params = new URLSearchParams(location.search);
    const querySection = params.get('section') || '';
    const target = hashSection || querySection;

    // A hash can name a whole chapter or a subsection inside one (e.g. #projects-rejection).
    const parent = target
      ? DOC_SECTIONS.find((s) => s.id === target || s.subHeadings?.some((h) => h.id === target))
      : undefined;

    if (target && parent) {
      setActiveSection(parent.id);
      setTimeout(() => {
        const el = document.getElementById(target);
        if (el) {
          const y = el.getBoundingClientRect().top + window.scrollY - 90;
          window.scrollTo({ top: y, behavior: 'smooth' });
        }
      }, parent.id === target ? 60 : 150);
    }
  }, [location.hash, location.search]);

  // Scroll-spy using IntersectionObserver so the sidebar follows the reader
  useEffect(() => {
    const elements = DOC_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      Boolean
    ) as HTMLElement[];
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0 && visible[0].target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      {
        rootMargin: '-100px 0px -65% 0px',
        threshold: 0,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [searchQuery]);

  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return DOC_SECTIONS;
    const q = searchQuery.toLowerCase().trim();
    return DOC_SECTIONS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.keywords.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const visibleIds = useMemo(
    () => new Set(filteredSections.map((s) => s.id)),
    [filteredSections]
  );

  const activeDocSection =
    DOC_SECTIONS.find((s) => s.id === activeSection) || DOC_SECTIONS[0];

  const getNeighbors = (id: string) => {
    const idx = DOC_SECTIONS.findIndex((s) => s.id === id);
    return {
      section: DOC_SECTIONS[idx] || DOC_SECTIONS[0],
      prevSection: idx > 0 ? DOC_SECTIONS[idx - 1] : undefined,
      nextSection: idx >= 0 && idx < DOC_SECTIONS.length - 1 ? DOC_SECTIONS[idx + 1] : undefined,
    };
  };

  return (
    <div className="max-w-[1360px] mx-auto px-2 sm:px-4 py-4 sm:py-6">
      {/* ─── Editorial Header Card (Matches CampaignBanner Design Language) ─── */}
      <div className="rounded-2xl bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-card border border-neutral-200/80 dark:border-neutral-800 overflow-hidden mb-6 sm:mb-8">
        {/* Top Bar */}
        <div className="px-5 sm:px-8 py-3.5 border-b border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/50 dark:bg-neutral-950/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
              GoBoard Docs v2
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              {DOC_SECTIONS.length} chapters · Student, Lecturer &amp; Admin Reference
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto flex-wrap">
            <a
              href="/llms.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200/70 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 font-semibold text-xs transition-colors cursor-pointer"
              title="Open concise index for LLMs and autonomous agents"
            >
              <Bot className="w-3.5 h-3.5 text-amber-500" />
              <span>Agents (llms.txt)</span>
            </a>
            <a
              href="/llms-full.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200/70 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 font-semibold text-xs transition-colors cursor-pointer"
              title="View full 19-chapter documentation in raw Markdown"
            >
              <FileText className="w-3.5 h-3.5 text-blue-500" />
              <span>Full Markdown</span>
            </a>
            <button
              type="button"
              onClick={() => navigate('/browse')}
              className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 font-semibold text-xs transition-colors cursor-pointer"
            >
              Back to Projects
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 space-y-3">
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              Godfrey Okoye University · Faculty of Computing
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-neutral-900 dark:text-white">
              Everything you need to build, collaborate &amp; level up.
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed max-w-2xl">
              Complete technical guides covering account verification, project publishing, the idempotent XP ledger, Git &amp; Linux terminal basics, Genesis Quests, faculty campaigns, and the student wallet.
            </p>
          </div>

          {/* Search & Quick Jump Column */}
          <div className="lg:col-span-5 space-y-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                type="text"
                placeholder="Search chapters & topics (e.g. Git, Quests, XP, ID, Lecturers)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200/80 dark:border-neutral-800 focus:border-neutral-400 dark:focus:border-neutral-600 focus:bg-white dark:focus:bg-neutral-900 focus:outline-none text-xs sm:text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[11px] font-mono text-neutral-400 mr-1">Jump:</span>
              {[
                { id: 'getting-started', label: '02 Setup' },
                { id: 'xp-system', label: '04 XP & Ranks' },
                { id: 'git-primer', label: '06 Git Primer' },
                { id: 'quests-grader', label: '08 Quests' },
                { id: 'campaigns', label: '11 Campaigns' },
                { id: 'lecturers', label: '14 Lecturers' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => scrollToSection(pill.id)}
                  className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200/80 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors cursor-pointer font-mono text-[11px] font-medium"
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ─── Mobile Collapsible Chapter Picker (Visible below lg) ─── */}
      <div className="lg:hidden sticky top-16 z-30 mb-6">
        <div className="rounded-2xl bg-white/95 dark:bg-neutral-900/95 border border-neutral-200/90 dark:border-neutral-800 shadow-card overflow-hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 shrink-0">
                {activeDocSection.number} / {DOC_SECTIONS.length}
              </span>
              <span className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                {activeDocSection.title}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-neutral-500 shrink-0">
              <span className="text-[11px] font-medium">Chapters</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileMenuOpen ? 'rotate-180' : ''}`}
              />
            </div>
          </button>

          {mobileMenuOpen && (
            <div className="max-h-80 overflow-y-auto border-t border-neutral-100 dark:border-neutral-800 p-2 space-y-0.5">
              {filteredSections.map((sec) => {
                const isActive = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 font-semibold'
                        : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span className="font-mono text-[11px] opacity-60">{sec.number}</span>
                      <span className="truncate">{sec.title}</span>
                    </div>
                    <span className="text-[10px] font-mono opacity-60 shrink-0 ml-2">
                      {sec.category}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── Main Documentation Grid ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sticky Sidebar Navigation (Desktop) */}
        <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20 space-y-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 p-3 shadow-2xs">
            <div className="flex items-center justify-between px-2.5 py-1.5 mb-1">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Chapters ({filteredSections.length})
              </span>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[11px] text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <nav className="space-y-0.5 max-h-[calc(100vh-14rem)] overflow-y-auto pr-1">
              {filteredSections.map((sec) => {
                const isActive = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`flex items-center justify-between w-full text-left px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 font-semibold'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-neutral-800/60 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive ? 'opacity-80' : 'text-neutral-400 dark:text-neutral-500'
                        }`}
                      >
                        {sec.number}
                      </span>
                      <span className="truncate">{sec.title}</span>
                    </div>
                    {isActive && <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-70" />}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Editorial Sidebar Support Card */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200/80 dark:border-neutral-800 text-xs space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-neutral-400 dark:text-neutral-500">
              Faculty of Computing
            </div>
            <div className="font-semibold text-neutral-900 dark:text-white text-[13px]">
              Need help with your project or quest?
            </div>
            <p className="text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Reach out to the Office of the Software Director (NACOS / Faculty of Computing) or jump straight to the FAQ.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection('faq')}
                className="flex-1 py-2 px-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 font-semibold transition-colors cursor-pointer text-center"
              >
                Read FAQ
              </button>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="flex-1 py-2 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 font-semibold transition-colors cursor-pointer text-center"
              >
                My Profile
              </button>
            </div>
          </div>
        </aside>

        {/* Content Body */}
        <main className="lg:col-span-9 space-y-8">
          {filteredSections.length === 0 && (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 p-10 text-center space-y-3">
              <div className="text-base font-bold text-neutral-900 dark:text-white">
                No chapters matched &ldquo;{searchQuery}&rdquo;
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Try searching for terms like <code className="font-mono">Git</code>, <code className="font-mono">XP</code>, <code className="font-mono">GoQuests</code>, <code className="font-mono">Verification</code>, or <code className="font-mono">Lecturer</code>.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold cursor-pointer"
              >
                Show All {DOC_SECTIONS.length} Chapters
              </button>
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 1: OVERVIEW
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('overview') && (
            <ChapterShell {...getNeighbors('overview')} onSelectSection={scrollToSection}>
              <OverviewChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 2: ACCOUNT SETUP & STUDENT VERIFICATION
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('getting-started') && (
            <ChapterShell {...getNeighbors('getting-started')} onSelectSection={scrollToSection}>
              <GettingStartedChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 3: SUBMITTING AND MANAGING PROJECTS
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('projects') && (
            <ChapterShell {...getNeighbors('projects')} onSelectSection={scrollToSection}>
              <ProjectsChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 4: XP, RANKS AND THE XP LEDGER
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('xp-system') && (
            <ChapterShell {...getNeighbors('xp-system')} onSelectSection={scrollToSection}>
              <XpSystemChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 5: LEADERBOARD AND HEALTHY COMPETITION
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('leaderboard') && (
            <ChapterShell {...getNeighbors('leaderboard')} onSelectSection={scrollToSection}>
              <LeaderboardChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 6: GIT AND GITHUB PRIMER
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('git-primer') && (
            <ChapterShell {...getNeighbors('git-primer')} onSelectSection={scrollToSection}>
              <GitPrimerChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 7: TERMINAL BASICS
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('terminal') && (
            <ChapterShell {...getNeighbors('terminal')} onSelectSection={scrollToSection}>
              <TerminalChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 8: GENESIS QUESTS AND GRADER
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('quests-grader') && (
            <ChapterShell {...getNeighbors('quests-grader')} onSelectSection={scrollToSection}>
              <QuestsGraderChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 9: OPEN-SOURCE AND PR GUIDE
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('pr-collaboration') && (
            <ChapterShell {...getNeighbors('pr-collaboration')} onSelectSection={scrollToSection}>
              <PrCollaborationChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 10: COMMITS AS LIVE UPDATES AND BUILD JOURNEY
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('git-commits') && (
            <ChapterShell {...getNeighbors('git-commits')} onSelectSection={scrollToSection}>
              <GitCommitsChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 11: CAMPAIGNS
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('campaigns') && (
            <ChapterShell {...getNeighbors('campaigns')} onSelectSection={scrollToSection}>
              <CampaignsChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 12: GOCOINS AND STUDENT WALLET
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('gocoins-economy') && (
            <ChapterShell {...getNeighbors('gocoins-economy')} onSelectSection={scrollToSection}>
              <GocoinsEconomyChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 13: LIT CLUB
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('lit-club') && (
            <ChapterShell {...getNeighbors('lit-club')} onSelectSection={scrollToSection}>
              <LitClubChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 14: FOR LECTURERS AND FACULTY
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('lecturers') && (
            <ChapterShell {...getNeighbors('lecturers')} onSelectSection={scrollToSection}>
              <LecturersChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 15: ADMIN GUIDE
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('admins') && (
            <ChapterShell {...getNeighbors('admins')} onSelectSection={scrollToSection}>
              <AdminsChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 16: PRIVACY, SECURITY AND DATA
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('privacy') && (
            <ChapterShell {...getNeighbors('privacy')} onSelectSection={scrollToSection}>
              <PrivacyChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 17: TECHNICAL OVERVIEW AND CONTRIBUTING
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('technical') && (
            <ChapterShell {...getNeighbors('technical')} onSelectSection={scrollToSection}>
              <TechnicalChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 18: FAQ AND TROUBLESHOOTING
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('faq') && (
            <ChapterShell {...getNeighbors('faq')} onSelectSection={scrollToSection}>
              <FaqChapter />
            </ChapterShell>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              CHAPTER 19: GLOSSARY AND CHANGELOG
             ═════════════════════════════════════════════════════════════════ */}
          {visibleIds.has('glossary') && (
            <ChapterShell {...getNeighbors('glossary')} onSelectSection={scrollToSection}>
              <GlossaryChapter />
            </ChapterShell>
          )}

          {/* ─── Clean Footer Navigation ─── */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <div>
              <div className="font-bold text-sm text-neutral-900 dark:text-white">
                Ready to publish your next build?
              </div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                Godfrey Okoye University · Faculty of Computing Developer Platform
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/browse')}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer"
              >
                Explore Projects
              </button>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 transition-colors cursor-pointer"
              >
                Back to Top ↑
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default DocsPage;
