/**
 * Admin only: keeps each listed user's private details (ID card, bank details) live
 * with one listener per user. Listeners are charged only for documents that change,
 * so a student's XP going up no longer re-reads every student's private details, and
 * a changed bank detail still shows straight away.
 */
export function watchPrivateDetails<D extends object>(
  onUpdate: () => void,
  listen: (uid: string, cb: (details: D) => void) => () => void
) {
  const known = new Map<string, D>();
  const unsubs = new Map<string, () => void>();
  let wanted: string[] = [];
  // Hold updates until every listed user's details have arrived, like the old one-shot read
  const ready = () => wanted.every((uid) => known.has(uid));

  return {
    watch(uids: string[]) {
      wanted = uids;
      const keep = new Set(uids);
      for (const [uid, stop] of unsubs) {
        if (!keep.has(uid)) {
          stop();
          unsubs.delete(uid);
          known.delete(uid);
        }
      }
      for (const uid of uids) {
        if (unsubs.has(uid)) continue;
        unsubs.set(
          uid,
          listen(uid, (details) => {
            known.set(uid, details);
            if (ready()) onUpdate();
          })
        );
      }
      if (ready()) onUpdate();
    },
    merge<T extends { uid: string }>(users: T[]): (T & Partial<D>)[] {
      return users.map((u) => ({ ...u, ...(known.get(u.uid) || {}) }));
    },
    stop() {
      for (const stop of unsubs.values()) stop();
      unsubs.clear();
      known.clear();
    },
  };
}
