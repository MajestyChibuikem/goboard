import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Coins, Globe, LogOut, Shield, Sparkles, User } from 'lucide-react';
import type { UserProfile } from '../contexts/AuthContext';
import { ThemeToggle } from './ThemeToggle';

// The menu under the avatar in the header: who's signed in, links to their profile,
// docs and (for admins) the Admin Queue, sign out and the theme. Moved out of App.tsx.
// It must fit any screen: at most the screen's width, and it scrolls rather than
// running off the bottom on a short or landscape phone screen.

export function AccountMenu({ user, profile, onSignOut, onClose, onOpenQuests }: {
  user: { uid: string; email?: string | null; displayName?: string | null };
  profile: UserProfile | null;
  onSignOut: () => void;
  onClose: () => void;
  onOpenQuests: () => void;
}) {
  const navigate = useNavigate();

  return (
    <div
      // Never wider than the screen, and scrolls instead of running off the bottom on short screens.
      className="absolute right-0 top-12 z-50 w-64 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-float animate-fade-up text-neutral-900 dark:text-neutral-100"
    >
      <div className="p-4 border-b border-neutral-100 dark:border-neutral-800">
        <div className="text-[13px] font-semibold text-neutral-900 dark:text-white truncate">{profile?.displayName || user.displayName || 'Student'}</div>
        <div className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate">{user.email}</div>
        {profile && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/60 px-2 py-0.5 rounded-md">
              <Coins className="w-3 h-3 text-amber-500" />
              {(profile.goCoins || 0).toLocaleString()} GC
            </span>
            <span className="text-[11px] font-medium text-gouni-primary dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-md">{profile.xp} XP</span>
            <span className="max-w-full text-[11px] text-neutral-400 truncate">{profile.rank}</span>
          </div>
        )}
      </div>
      <div className="p-1.5 space-y-0.5">
        <button
          onClick={() => { onClose(); onOpenQuests(); }}
          className="flex items-center gap-2 w-full min-w-0 text-left px-3 py-2 text-[13px] text-amber-700 dark:text-amber-400 font-medium hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-xl transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4 shrink-0 text-amber-500" /> <span className="truncate">Builder Quests & Bounty</span>
        </button>
        <button
          onClick={() => { onClose(); navigate('/profile'); }}
          className="flex items-center gap-2 w-full min-w-0 text-left px-3 py-2 text-[13px] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
        >
          <User className="w-4 h-4 shrink-0" /> <span className="truncate">My Profile & Wallet</span>
        </button>
        <button
          onClick={() => { onClose(); navigate(`/u/${encodeURIComponent(profile?.handle || user.uid)}`); }}
          className="flex items-center gap-2 w-full min-w-0 text-left px-3 py-2 text-[13px] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
        >
          <Globe className="w-4 h-4 shrink-0" /> <span className="shrink-0">My Public Profile</span>
          {profile?.handle && (
            <span className="ml-auto min-w-0 text-[11px] text-neutral-400 dark:text-neutral-500 truncate">@{profile.handle}</span>
          )}
        </button>
        <button
          onClick={() => { onClose(); navigate('/docs'); }}
          className="flex items-center gap-2 w-full min-w-0 text-left px-3 py-2 text-[13px] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
        >
          <BookOpen className="w-4 h-4 shrink-0" /> <span className="truncate">Docs & Guides</span>
        </button>
        {profile?.isAdmin && (
          <button
            onClick={() => { onClose(); navigate('/admin'); }}
            className="flex items-center gap-2 w-full min-w-0 text-left px-3 py-2 text-[13px] text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-xl transition-colors cursor-pointer"
          >
            <Shield className="w-4 h-4 shrink-0" /> <span className="truncate">Admin Queue</span>
          </button>
        )}
        <button
          onClick={() => { onClose(); onSignOut(); }}
          className="flex items-center gap-2 w-full min-w-0 text-left px-3 py-2 text-[13px] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" /> <span className="truncate">Sign Out</span>
        </button>
      </div>
      <div className="p-3 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-850/50">
        <div className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-2">
          Theme Mode
        </div>
        <ThemeToggle variant="segmented" />
      </div>
    </div>
  );
}
