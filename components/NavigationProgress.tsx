import React, { useEffect, useState } from 'react';
import { useNavigation } from 'react-router-dom';

/**
 * Thin bar at the top of the window while the router loads the next page, so a
 * click never looks ignored. Waits 120ms so fast navigations don't flash it.
 */
export const NavigationProgress: React.FC = () => {
  const busy = useNavigation().state !== 'idle';
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!busy) {
      setVisible(false);
      return;
    }
    const t = window.setTimeout(() => setVisible(true), 120);
    return () => window.clearTimeout(t);
  }, [busy]);

  if (!visible) return null;
  return (
    <div role="progressbar" aria-label="Loading page" className="fixed top-0 inset-x-0 z-[100] h-0.5 overflow-hidden bg-amber-500/20">
      <div className="h-full w-1/3 bg-amber-500 animate-gb-nav-progress" />
    </div>
  );
};
