import React from 'react';
import { m as motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { RANK_EMOJIS, formatDate, formatTimeAgo } from '../../services/utils';
import { Project } from '../../types';
import {
  Layers,
  Flame,
  Clock,
  CheckCircle2,
  Github,
  GitFork,
  Star,
  RefreshCw,
  ExternalLink,
  Unlink,
  GitCommit,
  Code2,
  Pin,
} from 'lucide-react';
import { STATUS_CONFIG, GITHUB_LANGUAGE_COLORS } from '../../constants';
import type { ProfileDisplay } from './profileDisplay';
import type { MyProjectsState } from './useMyProjects';
import type { GitHubConnectionState } from './useGitHubConnection';
import type { UserProfile as Profile } from '../../contexts/AuthContext';
import { RANK_PROGRESS } from './profileDisplay';

/** Part of the profile page (moved out of UserProfile.tsx unchanged). */
export function OverviewTab({ view, projects, gh, profile, onProjectClick }: {
  view: ProfileDisplay;
  projects: MyProjectsState;
  gh: GitHubConnectionState;
  profile: Profile;
  onProjectClick: (project: Project) => void;
}) {
  const { currentTier, progressInTier, accentColor } = view;
  const { myProjects, contributedProjects, loading } = projects;
  const { connectingGitHub, syncingGitHub, showUsernameConnect, setShowUsernameConnect, githubUsernameInput, setGithubUsernameInput, handleConnectGitHubOAuth, handleConnectGitHubUsername, handleSyncGitHub, handleDisconnectGitHub, handleTogglePin } = gh;

  return (
    <motion.div
      key="tab-overview"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
    {/* Rank Progress Card */}
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">{RANK_EMOJIS[profile.rank] || '🎓'}</span>
          <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">{profile.rank}</span>
        </div>
        {currentTier.max !== Infinity ? (
          <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            <span className="font-bold text-neutral-900 dark:text-neutral-100">{profile.xp}</span> / {currentTier.max + 1} XP
          </span>
        ) : (
          <span className="text-xs font-bold text-gouni-primary dark:text-blue-400">MAX RANK</span>
        )}
      </div>

      <div className="relative w-full h-3 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
        <div
          className="absolute top-0 left-0 h-full rounded-full transition-[width] duration-700 ease-out"
          style={{
            width: `${progressInTier}%`,
            backgroundColor: accentColor,
          }}
        />
      </div>

      <div className="flex justify-between mt-2">
        <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">Current Tier</span>
        {currentTier.max !== Infinity && (
          <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
            Next: {RANK_PROGRESS[RANK_PROGRESS.indexOf(currentTier) + 1]?.rank || 'Next Rank'}
          </span>
        )}
      </div>
    </div>

    {/* Stats Grid */}
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 text-center">
        <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{myProjects.length}</div>
        <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Projects</div>
      </div>
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 text-center">
        <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">
          {myProjects.reduce((acc, p) => acc + p.likes, 0)}
        </div>
        <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Total Votes</div>
      </div>
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 text-center">
        <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
          {(profile.goCoins || 0).toLocaleString()}
        </div>
        <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">GoCoins</div>
      </div>
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 text-center">
        <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{profile.seasonXp}</div>
        <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Season XP</div>
      </div>
      {/* Full width on phones so the fifth card doesn't sit alone in half a row */}
      <div className="col-span-2 sm:col-span-1 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 text-center">
        <div className="flex items-center justify-center gap-1">
          <Flame className="w-5 h-5 text-orange-500" />
          <span className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{profile.streakDays}</span>
        </div>
        <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Day Streak</div>
      </div>
    </div>

    {/* ── Discord-Style GitHub Developer & Coding Productivity Card ── */}
    <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xs">
      <div className="bg-gradient-to-r from-[#0d1117] via-[#161b22] to-[#1f2937] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
            <Github className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold tracking-tight">GitHub Developer Profile & Activity</h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                +15 XP / Active Day
              </span>
            </div>
            <p className="text-[11px] text-neutral-400">
              {profile.githubProfile?.username
                ? `Synced from @${profile.githubProfile.displayUsername || profile.githubProfile.username}. Earn XP for each day you push code (GitHub-verified accounts).`
                : 'Connect GitHub to import projects in 1 click, get recognized as a contributor, and track coding productivity'}
            </p>
          </div>
        </div>

        {profile.githubProfile && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSyncGitHub}
              disabled={syncingGitHub}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingGitHub ? 'animate-spin' : ''}`} />
              {syncingGitHub ? 'Syncing...' : 'Sync Activity'}
            </button>
            <button aria-label="Disconnect GitHub"
              type="button"
              onClick={handleDisconnectGitHub}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-xs font-medium text-red-200 transition-colors cursor-pointer"
              title="Disconnect GitHub"
            >
              <Unlink className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {!profile.githubProfile ? (
        <div className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-lg">
              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Link your GitHub account to showcase your code & open-source contributions
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Whenever your commits or Pull Requests land in any GoBoard project repository, you'll automatically appear as a verified contributor and earn Builder XP.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleConnectGitHubOAuth}
                disabled={connectingGitHub}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-900 text-xs font-semibold transition shadow-xs disabled:opacity-50 cursor-pointer"
              >
                <Github className="w-4 h-4" />
                {connectingGitHub ? 'Connecting...' : 'Connect with GitHub'}
              </button>
              <button
                type="button"
                onClick={() => setShowUsernameConnect(!showUsernameConnect)}
                className="px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-600 dark:text-neutral-300 transition-colors cursor-pointer"
              >
                Use Username
              </button>
            </div>
          </div>

          {showUsernameConnect && (
            <form
              onSubmit={handleConnectGitHubUsername}
              className="mt-4 pt-4 border-t border-neutral-100 dark:border-neutral-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <div className="relative flex-grow">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-neutral-400 dark:text-neutral-500">
                  github.com/
                </span>
                <input
                  type="text"
                  value={githubUsernameInput}
                  onChange={(e) => setGithubUsernameInput(e.target.value)}
                  placeholder="your-github-username"
                  className="w-full pl-24 pr-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900/15 dark:focus:ring-white/20"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={connectingGitHub || !githubUsernameInput.trim()}
                className="px-4 py-2 rounded-xl bg-gouni-primary hover:bg-gouni-dark text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {connectingGitHub ? 'Fetching...' : 'Link Profile'}
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="p-6 space-y-6">
          {/* Connected Identity Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {profile.githubProfile.avatarUrl && (
                <img
                  src={profile.githubProfile.avatarUrl}
                  alt={profile.githubProfile.displayUsername}
                  className="w-12 h-12 rounded-2xl border border-neutral-200 dark:border-neutral-700 object-cover"
                />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <a
                    href={profile.githubProfile.profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base font-bold text-neutral-900 dark:text-neutral-100 hover:text-gouni-primary dark:hover:text-blue-400 transition-colors inline-flex items-center gap-1"
                  >
                    @{profile.githubProfile.displayUsername || profile.githubProfile.username}
                    <ExternalLink className="w-3.5 h-3.5 text-neutral-400" />
                  </a>
                  {profile.githubProfile.isVerifiedOAuth ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      OAuth Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                      Public Sync
                    </span>
                  )}
                </div>
                {profile.githubProfile.bio && (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-1">
                    {profile.githubProfile.bio}
                  </p>
                )}
              </div>
            </div>

            <div className="text-[11px] text-neutral-400 dark:text-neutral-500">
              Last synced {formatDate(profile.githubProfile.lastSyncedAt).split(',')[0]}
            </div>
          </div>

          {/* 4-Pillar Productivity & Activity Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl p-4 border border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                <GitCommit className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                30d Commits & PRs
              </div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-100 mt-1">
                {profile.githubProfile.recentCommits30d || 0}
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl p-4 border border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                Active Days (30d)
              </div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-100 mt-1">
                {profile.githubProfile.activeCodingDays30d || 0}
                <span className="text-xs font-medium text-neutral-400 dark:text-neutral-500 ml-1">days</span>
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl p-4 border border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                <Code2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Public Repos
              </div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-100 mt-1">
                {profile.githubProfile.publicRepos || 0}
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl p-4 border border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                <Star className="w-3.5 h-3.5 text-amber-500" />
                Total Repo Stars
              </div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-100 mt-1">
                {profile.githubProfile.totalStars || 0}
              </div>
            </div>
          </div>

          {/* Top Languages Breakdown Bar */}
          {profile.githubProfile.topLanguages && profile.githubProfile.topLanguages.length > 0 && (
            <div>
              <div className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-2">
                Top Languages Across Repositories
              </div>
              <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-neutral-100 dark:bg-neutral-800">
                {profile.githubProfile.topLanguages.map((lang) => (
                  <div
                    key={lang.name}
                    style={{
                      width: `${Math.max(lang.percentage, 6)}%`,
                      backgroundColor: GITHUB_LANGUAGE_COLORS[lang.name] || '#64748b',
                    }}
                    title={`${lang.name}: ${lang.percentage}%`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-2.5">
                {profile.githubProfile.topLanguages.map((lang) => (
                  <span
                    key={lang.name}
                    className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300 font-medium"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        backgroundColor: GITHUB_LANGUAGE_COLORS[lang.name] || '#64748b',
                      }}
                    />
                    {lang.name}
                    <span className="text-neutral-400 dark:text-neutral-500">{lang.percentage}%</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Pinned & Active Repositories Strip */}
          {profile.githubProfile.topRepos && profile.githubProfile.topRepos.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                  <Pin className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  Pinned & Active Repositories
                </div>
                <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                  Click pin to feature any repo
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {profile.githubProfile.topRepos.slice(0, 4).map((repo) => (
                  <div
                    key={repo.id}
                    className="p-3.5 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-800/40 hover:bg-neutral-50 dark:hover:bg-neutral-800/70 transition group flex flex-col justify-between relative"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <a
                            href={repo.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-neutral-900 dark:text-neutral-100 group-hover:text-gouni-primary dark:group-hover:text-blue-400 truncate hover:underline"
                          >
                            {repo.name}
                          </a>
                          {repo.isPinned && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shrink-0">
                              <Pin className="w-2.5 h-2.5 fill-indigo-500" /> Pinned
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button aria-label={repo.isPinned ? 'Unpin repository' : 'Pin to top of profile'}
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleTogglePin(repo.name);
                            }}
                            title={repo.isPinned ? 'Unpin repository' : 'Pin to top of profile'}
                            className={`p-1 rounded-lg transition-colors cursor-pointer ${
                              repo.isPinned
                                ? 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 bg-indigo-50 dark:bg-indigo-950/40'
                                : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-700'
                            }`}
                          >
                            <Pin className={`w-3 h-3 ${repo.isPinned ? 'fill-indigo-600 dark:fill-indigo-400' : ''}`} />
                          </button>
                          <a aria-label="View on GitHub"
                            href={repo.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-700 transition-colors"
                            title="View on GitHub"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>

                      {repo.description && (
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-1 mt-1">
                          {repo.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2.5 text-[11px] text-neutral-400 dark:text-neutral-500">
                      {repo.language && (
                        <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300 font-medium">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{
                              backgroundColor:
                                GITHUB_LANGUAGE_COLORS[repo.language] || '#64748b',
                            }}
                          />
                          {repo.language}
                        </span>
                      )}
                      {repo.pushedAt && (
                        <span className="inline-flex items-center gap-1 text-neutral-500 dark:text-neutral-400 font-medium">
                          <Clock className="w-3 h-3 text-neutral-400 dark:text-neutral-500" />
                          Pushed {formatTimeAgo(repo.pushedAt)}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5">
                        <Star className="w-3 h-3 text-amber-500" /> {repo.stargazersCount}
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <GitFork className="w-3 h-3 text-neutral-400 dark:text-neutral-500" /> {repo.forksCount}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Commits Feed */}
          {profile.githubProfile.recentCommitsList && profile.githubProfile.recentCommitsList.length > 0 && (
            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                  <GitCommit className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Recent Commits across Active Repositories
                </div>
                <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                  Direct GitHub commit log
                </span>
              </div>

              <div className="space-y-2">
                {profile.githubProfile.recentCommitsList.map((c, idx) => (
                  <a
                    key={`${c.repoName}-${c.sha}-${idx}`}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-2xl border border-neutral-200/70 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-800/40 hover:bg-neutral-50 dark:hover:bg-neutral-800/70 transition flex flex-col sm:flex-row sm:items-center justify-between gap-2 group"
                  >
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                      <span className="shrink-0 p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 mt-0.5 sm:mt-0">
                        <GitCommit className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-gouni-primary dark:group-hover:text-blue-400 transition-colors truncate">
                          {c.message}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-neutral-400 dark:text-neutral-500">
                          <span className="font-mono text-[10px] text-neutral-700 dark:text-neutral-300 bg-neutral-200/60 dark:bg-neutral-800 px-1.5 py-0.5 rounded font-semibold">
                            {c.repoName}
                          </span>
                          <span>•</span>
                          <span>{formatTimeAgo(c.date)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <span className="font-mono text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1">
                        {c.sha}
                        <ExternalLink className="w-2.5 h-2.5 text-neutral-400" />
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>

    {/* My Projects */}
    <div>
      <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 mb-4 flex items-center gap-2">
        <Layers className="w-5 h-5 text-neutral-400 dark:text-neutral-500" />
        My Projects
      </h2>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map(i => (
            <div key={i} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 animate-pulse">
              <div className="h-4 bg-neutral-100 dark:bg-neutral-800 rounded w-1/3 mb-3" />
              <div className="h-3 bg-neutral-100 dark:bg-neutral-800 rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : myProjects.length > 0 ? (
        <div className="space-y-3">
          {myProjects.map(project => (
            <div
              key={project.id}
              onClick={() => onProjectClick(project)}
              className="flex items-center gap-4 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 hover:border-neutral-300 dark:hover:border-neutral-700 hover:shadow-card-hover transition cursor-pointer"
            >
              <div className="w-16 h-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 overflow-hidden shrink-0">
                <img src={project.imageUrl || undefined} alt="" className="w-full h-full object-cover" />
              </div>
              <div className="flex-grow min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">{project.title}</h3>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_CONFIG[project.status].color}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${STATUS_CONFIG[project.status].dot}`} />
                    {STATUS_CONFIG[project.status].label}
                  </span>
                  {project.openToContributions && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      <GitFork className="w-2.5 h-2.5" /> Open to PRs
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-400 dark:text-neutral-500 truncate">{project.description}</p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">{project.likes}</div>
                <div className="text-[10px] text-neutral-400 dark:text-neutral-500">votes</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800">
          <p className="text-xs text-neutral-400 dark:text-neutral-500">You haven't submitted any projects yet.</p>
        </div>
      )}
    </div>

    {/* Open-Source Contributions on GoBoard */}
    {contributedProjects.length > 0 && (
      <div>
        <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 mb-4 flex items-center gap-2">
          <GitFork className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          Open-Source Contributions ({contributedProjects.length})
        </h2>
        <div className="space-y-3">
          {contributedProjects.map((project) => (
            <div
              key={project.id}
              onClick={() => onProjectClick(project)}
              className="flex items-center gap-4 bg-white dark:bg-neutral-900 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 p-4 hover:border-emerald-300 dark:hover:border-emerald-700 hover:shadow-card-hover transition cursor-pointer"
            >
              <div className="w-16 h-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 overflow-hidden shrink-0">
                <img src={project.imageUrl || undefined} alt="" className="w-full h-full object-cover" />
              </div>
              <div className="flex-grow min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">{project.title}</h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <Github className="w-2.5 h-2.5" /> Verified Contributor
                  </span>
                </div>
                <p className="text-xs text-neutral-400 dark:text-neutral-500 truncate">
                  By {project.displayName || project.studentName} • {project.description}
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">{project.likes}</div>
                <div className="text-[10px] text-neutral-400 dark:text-neutral-500">votes</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
        </motion.div>
  );
}
