import React, { createContext, useContext, useRef, useCallback, useState } from 'react';
import { getUserProfile } from '../services/firestoreService';
import { useAuth } from './AuthContext';

interface CachedUser {
  displayName: string;
  photoURL: string | null;
}

/** How long a looked-up name and photo are trusted before being read again. */
export const USER_CACHE_TTL_MS = 10 * 60 * 1000;

/** True when an entry should be read again (missing, or older than the TTL). */
export function isStale(fetchedAt: number | undefined, now = Date.now()): boolean {
  return fetchedAt === undefined || now - fetchedAt >= USER_CACHE_TTL_MS;
}

interface UserCacheContextValue {
  getUser: (uid: string) => CachedUser | null;
  fetchUser: (uid: string) => void;
}

const UserCacheContext = createContext<UserCacheContextValue>({
  getUser: () => null,
  fetchUser: () => {},
});

export const useUserCache = () => useContext(UserCacheContext);

/** Resolve a user's current displayName and photoURL by uid, with static fallbacks. */
export function useResolvedUser(uid?: string, fallbackName?: string, fallbackPhoto?: string | null) {
  const { getUser, fetchUser } = useUserCache();

  React.useEffect(() => {
    if (uid) fetchUser(uid);
  }, [uid, fetchUser]);

  const cached = uid ? getUser(uid) : null;
  return {
    displayName: cached?.displayName || fallbackName || 'Student',
    photoURL: cached?.photoURL || fallbackPhoto || null,
  };
}

export const UserCacheProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile } = useAuth();
  const cache = useRef<Record<string, CachedUser & { fetchedAt: number }>>({});
  const pending = useRef<Set<string>>(new Set());
  const [, setTick] = useState(0);

  // Names and photos are read again after USER_CACHE_TTL_MS, so a renamed student
  // shows up without a reload. The old value stays on screen while it refreshes.
  const fetchUser = useCallback((uid: string) => {
    if (!uid || pending.current.has(uid) || !isStale(cache.current[uid]?.fetchedAt)) return;
    pending.current.add(uid);

    getUserProfile(uid).then((data) => {
      pending.current.delete(uid);
      if (data) {
        cache.current[uid] = {
          displayName: (data as any).displayName || 'Student',
          photoURL: (data as any).photoURL || null,
          fetchedAt: Date.now(),
        };
        setTick((t) => t + 1);
      }
    }).catch(() => {
      pending.current.delete(uid);
    });
  }, []);

  // The signed-in user always sees their own current name and photo
  const ownName = profile?.displayName;
  const ownPhoto = profile?.photoURL ?? null;
  const ownUid = profile?.uid;
  const getUser = useCallback((uid: string): CachedUser | null => {
    if (uid && uid === ownUid && ownName) return { displayName: ownName, photoURL: ownPhoto };
    return cache.current[uid] || null;
  }, [ownUid, ownName, ownPhoto]);

  return (
    <UserCacheContext.Provider value={{ getUser, fetchUser }}>
      {children}
    </UserCacheContext.Provider>
  );
};
