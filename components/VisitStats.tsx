import React, { useEffect, useState } from 'react';
import { Activity, Clock, Eye, Users } from 'lucide-react';
import { getVisitSummary, type VisitSummary } from '../services/telemetryService';
import { formatDuration } from '../shared/telemetry';

const ROUTE_NAMES: Record<string, string> = {
  '/': 'Landing page',
  '/browse': 'Browse projects',
  '/leaderboard': 'Leaderboard',
  '/lit-club': 'Lit Club',
  '/docs': 'Docs',
  '/stats': 'Stats',
  '/welcome': 'Onboarding',
  '/profile': 'Own profile',
  '/admin': 'Admin',
  '/project/:id': 'Project pages',
  '/writing/:id': 'Writing pages',
  '/u/:handle': 'Public profiles',
};

const shortDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`;

/**
 * Single-series column chart: one hue, 4px rounded tops anchored to the baseline,
 * a 2px gap between columns, and a hover readout (no legend needed for one series).
 */
const Columns: React.FC<{
  values: number[];
  labelFor: (i: number) => string;
  valueLabel: (v: number) => string;
  axisLabels: [string, string, string];
  name: string;
}> = ({ values, labelFor, valueLabel, axisLabels, name }) => {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...values);
  return (
    <div>
      <div className="h-5 text-[11px] text-neutral-600 dark:text-neutral-300 tabular-nums" aria-live="polite">
        {hover !== null ? (
          <>
            <span className="font-semibold">{labelFor(hover)}</span> · {valueLabel(values[hover])}
          </>
        ) : (
          <span className="text-neutral-400">Hover a column for the exact number</span>
        )}
      </div>
      <div
        className="relative h-32 flex items-end gap-[2px] border-b border-neutral-200 dark:border-neutral-800"
        role="img"
        aria-label={`${name}: ${values.map((v, i) => `${labelFor(i)} ${v}`).join(', ')}`}
        onMouseLeave={() => setHover(null)}
      >
        {values.map((v, i) => (
          <div
            key={i}
            className="relative flex-1 h-full flex items-end cursor-default"
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            tabIndex={-1}
          >
            <div
              className={`w-full rounded-t-[4px] transition-colors ${
                hover === i ? 'bg-amber-600 dark:bg-amber-300' : 'bg-amber-500 dark:bg-amber-400'
              }`}
              style={{ height: v > 0 ? `${Math.max((v / max) * 100, 2)}%` : '0%' }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-neutral-400 tabular-nums">
        <span>{axisLabels[0]}</span>
        <span>{axisLabels[1]}</span>
        <span>{axisLabels[2]}</span>
      </div>
    </div>
  );
};

/** "Last 30 days" visits from GoBoard's own tracker (analyticsDaily). */
export const VisitStats: React.FC = () => {
  const [data, setData] = useState<VisitSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getVisitSummary(30)
      .then(setData)
      .catch((err) => {
        console.warn('Could not load visit stats:', err);
        setFailed(true);
      });
  }, []);

  if (failed) return null;

  const tiles = data
    ? [
        { icon: Eye, label: 'Page views', value: data.visits.toLocaleString() },
        { icon: Users, label: 'Visits (sessions)', value: data.sessions.toLocaleString() },
        { icon: Clock, label: 'Avg. time per visit', value: data.sessions ? formatDuration(data.avgSessionMs) : '—' },
      ]
    : [];
  const maxPage = data?.topPages.length ? data.topPages[0].views : 1;
  const busiest = data ? data.hours.indexOf(Math.max(...data.hours)) : -1;

  return (
    <section className="p-6 rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs space-y-6">
      <div>
        <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
          <Activity className="w-4 h-4 text-amber-500" />
          Last 30 days
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
          Counted by GoBoard itself: no third-party analytics, no IP addresses, and visitors with Do Not Track are skipped.
        </p>
      </div>

      {!data ? (
        <div className="h-40 rounded-2xl bg-neutral-50 dark:bg-neutral-800/40 animate-pulse" />
      ) : data.visits === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-400">Visit numbers will appear here as people use GoBoard.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {tiles.map((t) => (
              <div
                key={t.label}
                className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200/60 dark:border-neutral-800"
              >
                <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                  <t.icon className="w-3.5 h-3.5" /> {t.label}
                </div>
                <div className="mt-1 text-2xl font-extrabold tabular-nums text-neutral-900 dark:text-white">{t.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1">Page views per day</h3>
              <Columns
                name="Page views per day"
                values={data.series.map((d) => d.visits)}
                labelFor={(i) => shortDay(data.series[i].day)}
                valueLabel={(v) => `${v.toLocaleString()} page view${v === 1 ? '' : 's'}`}
                axisLabels={[shortDay(data.series[0].day), shortDay(data.series[14].day), 'Today']}
              />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1">
                Busy hours (Lagos time){busiest >= 0 ? ` · busiest ${hourLabel(busiest)}` : ''}
              </h3>
              <Columns
                name="Page views by hour of day"
                values={data.hours}
                labelFor={(i) => `${hourLabel(i)}–${hourLabel((i + 1) % 24)}`}
                valueLabel={(v) => `${v.toLocaleString()} page view${v === 1 ? '' : 's'}`}
                axisLabels={['00:00', '12:00', '23:00']}
              />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-3">Top pages</h3>
            <div className="space-y-2.5">
              {data.topPages.map((p) => (
                <div key={p.route} className="grid grid-cols-[9rem_1fr_3.5rem] sm:grid-cols-[12rem_1fr_4rem] items-center gap-3 text-xs">
                  <span className="text-neutral-700 dark:text-neutral-300 truncate">{ROUTE_NAMES[p.route] || p.route}</span>
                  <div className="h-2.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 dark:bg-amber-400"
                      style={{ width: `${Math.max((p.views / maxPage) * 100, 3)}%` }}
                    />
                  </div>
                  <span className="text-right tabular-nums text-neutral-600 dark:text-neutral-400">{p.views.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
};
