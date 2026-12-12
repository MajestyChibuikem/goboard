import { describe, it, expect, vi } from 'vitest';
import { watchPrivateDetails } from '../../utils/watchPrivateDetails';

type Details = { bank?: string };

// A fake "Firestore": records listeners so the test can push changes to them
function fakeListeners() {
  const live = new Map<string, (d: Details) => void>();
  const opened: string[] = [];
  const closed: string[] = [];
  const listen = (uid: string, cb: (d: Details) => void) => {
    opened.push(uid);
    live.set(uid, cb);
    return () => {
      closed.push(uid);
      live.delete(uid);
    };
  };
  const push = (uid: string, d: Details) => live.get(uid)!(d);
  return { listen, push, opened, closed, live };
}

describe('watchPrivateDetails', () => {
  it('waits for every listed user before the first update', () => {
    const fx = fakeListeners();
    const onUpdate = vi.fn();
    const w = watchPrivateDetails<Details>(onUpdate, fx.listen);
    w.watch(['a', 'b']);
    fx.push('a', { bank: 'A1' });
    expect(onUpdate).not.toHaveBeenCalled();
    fx.push('b', { bank: 'B1' });
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(w.merge([{ uid: 'a' }, { uid: 'b' }])).toEqual([{ uid: 'a', bank: 'A1' }, { uid: 'b', bank: 'B1' }]);
  });

  it('opens one listener per user, not one per list update', () => {
    const fx = fakeListeners();
    const w = watchPrivateDetails<Details>(() => {}, fx.listen);
    w.watch(['a', 'b']);
    fx.push('a', {});
    fx.push('b', {});
    // A student's XP changes: the user list fires again with the same people
    w.watch(['a', 'b']);
    w.watch(['b', 'a']);
    expect(fx.opened).toEqual(['a', 'b']);
  });

  it('updates straight away when a private detail changes', () => {
    const fx = fakeListeners();
    const onUpdate = vi.fn();
    const w = watchPrivateDetails<Details>(onUpdate, fx.listen);
    w.watch(['a']);
    fx.push('a', { bank: 'old' });
    fx.push('a', { bank: 'new' });
    expect(onUpdate).toHaveBeenCalledTimes(2);
    expect(w.merge([{ uid: 'a' }])[0].bank).toBe('new');
  });

  it('re-emits when the user list changes, and stops listening to users who left', () => {
    const fx = fakeListeners();
    const onUpdate = vi.fn();
    const w = watchPrivateDetails<Details>(onUpdate, fx.listen);
    w.watch(['a', 'b']);
    fx.push('a', {});
    fx.push('b', {});
    onUpdate.mockClear();

    w.watch(['a']); // b left the list
    expect(fx.closed).toEqual(['b']);
    expect(onUpdate).toHaveBeenCalledTimes(1);

    w.watch(['a', 'c']); // c joined: wait for c's details
    expect(onUpdate).toHaveBeenCalledTimes(1);
    fx.push('c', { bank: 'C' });
    expect(onUpdate).toHaveBeenCalledTimes(2);
  });

  it('updates for an empty list and closes everything on stop', () => {
    const fx = fakeListeners();
    const onUpdate = vi.fn();
    const w = watchPrivateDetails<Details>(onUpdate, fx.listen);
    w.watch([]);
    expect(onUpdate).toHaveBeenCalledTimes(1);
    w.watch(['a', 'b']);
    w.stop();
    expect(fx.live.size).toBe(0);
  });
});
