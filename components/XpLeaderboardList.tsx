import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag } from 'lucide-react';
import { fetchLeaderboardPage, type LeaderboardEntry } from '../services/firestoreService';
import { normalizeAcademicLevel } from '../shared/profileOptions';
import { PIONEER_XP } from '../shared/badges';
import { useAuth } from '../contexts/AuthContext';
import { getRank } from '../services/utils';
import { TopBadges } from './BadgeIcon';

export type LevelScope = 'level' | 'global';

/**
 * Home sidebar "Top XP": defaults to the student's own level, with a Global toggle.
 * Pass scope/onScopeChange to share the toggle with the feed.
 */
export const XpLeaderboardList: React.FC<{
  onSelect: (uid: string) => void;
  scope?: LevelScope;
  onScopeChange?: (scope: LevelScope) => void;
}> = ({ onSelect, scope: controlledScope, onScopeChange }) => {
  const { profile } = useAuth();
  const myLevel = normalizeAcademicLevel(profile?.academicLevel);
  const [ownScope, setOwnScope] = useState<LevelScope>(myLevel ? 'level' : 'global');
  const scope = controlledScope ?? ownScope;
  const setScope = (s: LevelScope) => (onScopeChange ? onScopeChange(s) : setOwnScope(s));
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);

  useEffect(() => {
    if (!myLevel && scope === 'level' && !onScopeChange) setOwnScope('global');
  }, [myLevel, scope, onScopeChange]);

  useEffect(() => {
    let cancelled = false;
    setEntries(null);
    fetchLeaderboardPage(scope === 'level' && myLevel ? myLevel : 'global', 'seasonXp', 5)
      .then((p) => !cancelled && setEntries(p.entries.filter((e) => e.seasonXp > 0)))
      .catch(() => !cancelled && setEntries([]));
    return () => {
      cancelled = true;
    };
  }, [scope, myLevel]);

  return (
    <div>
      {myLevel && (
        <div className="flex gap-1 px-3 pb-2">
          {(['level', 'global'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                scope === s
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              {s === 'level' ? myLevel : 'Global'}
            </button>
          ))}
        </div>
      )}

      {entries === null ? (
        <div className="space-y-2 px-3 py-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="px-4 py-5 text-center">
          <Flag className="w-5 h-5 text-amber-500 mx-auto mb-1" />
          <p className="text-[12px] font-semibold text-neutral-700 dark:text-neutral-300">Be the Pioneer</p>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            First in {scope === 'level' ? myLevel : 'the season'} to {PIONEER_XP} XP earns the Pioneer badge.
          </p>
        </div>
      ) : (
        entries.map((u, idx) => (
          <button
            type="button"
            key={u.uid}
            onClick={() => onSelect(u.uid)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors cursor-pointer w-full text-left"
          >
            <div className="relative">
              {u.photoURL ? (
                <img src={u.photoURL} alt="" className="w-8 h-8 rounded-full object-cover" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gouni-secondary flex items-center justify-center text-[11px] font-bold text-gouni-dark">
                  {u.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold border-2 border-white dark:border-neutral-900 ${
                  idx === 0
                    ? 'bg-amber-400 text-amber-900'
                    : idx === 1
                    ? 'bg-neutral-300 text-neutral-700'
                    : idx === 2
                    ? 'bg-orange-300 text-orange-800'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {idx + 1}
              </span>
            </div>
            <div className="flex-grow min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-[13px] font-medium text-neutral-900 dark:text-neutral-100 truncate">{u.displayName}</span>
                <TopBadges badges={u.badges} max={2} />
              </div>
              <div className="text-[11px] text-neutral-400 dark:text-neutral-500">
                {u.seasonXp} XP · {getRank(u.xp)}
              </div>
            </div>
          </button>
        ))
      )}

      <Link
        to={`/leaderboard${scope === 'level' && myLevel ? `?level=${encodeURIComponent(myLevel)}` : '?level=global'}`}
        className="block text-center text-[11px] font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white py-2"
      >
        See full leaderboard →
      </Link>
    </div>
  );
};
