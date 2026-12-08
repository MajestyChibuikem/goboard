import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { countdownParts, countdownTarget, campaignPhase, type Campaign, type CampaignPhase } from '../shared/campaigns';

/** Current time, refreshed every `intervalMs`. Lets phases and countdowns move on their own. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export const PHASE_LABEL: Record<CampaignPhase, string> = {
  upcoming: 'Opening soon',
  open: 'Open for entries',
  judging: 'Judging',
  closed: 'Ended',
  hidden: 'Not published',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** "Closes in 3d 04:12:09" style countdown for a campaign, or the phase label when there's nothing to count to. */
export const CampaignCountdown: React.FC<{ campaign: Campaign; className?: string }> = ({ campaign, className = '' }) => {
  const now = useNow(1000);
  const target = countdownTarget(campaign, now);
  if (!target) {
    return (
      <span className={`inline-flex items-center gap-1.5 tabular-nums ${className}`}>
        <Clock className="w-3.5 h-3.5" />
        {PHASE_LABEL[campaignPhase(campaign, now)]}
      </span>
    );
  }
  const p = countdownParts(target.at, now);
  return (
    <span className={`inline-flex items-center gap-1.5 tabular-nums ${className}`} title={new Date(target.at).toLocaleString()}>
      <Clock className="w-3.5 h-3.5" />
      {target.label}{' '}
      {p.days > 0 ? `${p.days}d ` : ''}
      {pad(p.hours)}:{pad(p.minutes)}:{pad(p.seconds)}
    </span>
  );
};
