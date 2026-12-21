import type React from 'react';

// Close a modal when its dark backdrop is clicked, but not when the click lands in
// the window itself, and not when a press starts inside the window and ends outside
// it (selecting text in a field and letting go past the edge mustn't close it).
//
// Spread the result on the full-screen element that holds the window:
//   <div className="fixed inset-0 ..." {...closeOnBackdrop(() => setOpen(false))}>
// Works without stopPropagation on the window, and for mouse, pen and touch.

const pressStartedOnBackdrop = new WeakMap<EventTarget, boolean>();

export function closeOnBackdrop(close: () => void) {
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      pressStartedOnBackdrop.set(e.currentTarget, e.target === e.currentTarget);
    },
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      const started = pressStartedOnBackdrop.get(e.currentTarget);
      pressStartedOnBackdrop.delete(e.currentTarget);
      if (e.target === e.currentTarget && started !== false) close();
    },
  };
}
