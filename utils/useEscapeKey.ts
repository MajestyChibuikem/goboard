import { useEffect, useRef } from 'react';

// Overlays that are open right now, oldest first. Esc closes only the newest one, so
// pressing it in a window opened on top of another (e.g. supporters over a project's
// edit dialog) doesn't close both.
const openOverlays: Array<{ close: () => void }> = [];
let listening = false;

function onKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.defaultPrevented || openOverlays.length === 0) return;
  e.preventDefault();
  openOverlays[openOverlays.length - 1].close();
}

/**
 * Close a menu, sheet or modal when Esc is pressed. Pass `active` = whether it is open
 * right now; components that only render while open can leave it as `true`.
 */
export function useEscapeKey(onEscape: () => void, active = true): void {
  const latest = useRef(onEscape);
  latest.current = onEscape;

  useEffect(() => {
    if (!active) return;
    const entry = { close: () => latest.current() };
    openOverlays.push(entry);
    if (!listening) {
      document.addEventListener('keydown', onKeyDown);
      listening = true;
    }
    return () => {
      const i = openOverlays.indexOf(entry);
      if (i !== -1) openOverlays.splice(i, 1);
    };
  }, [active]);
}
