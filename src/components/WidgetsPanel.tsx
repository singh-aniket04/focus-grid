import { memo, useEffect, useState } from 'react';
import type { Last7DayBar } from '../lib/stats';
import { formatDurationCompact } from '../lib/dates';
import type { Quote } from '../types';
import { pickQuoteIndex } from '../lib/quotes';

type WidgetId = 'quote' | 'goal' | 'chart';

interface WidgetsPanelProps {
  quotes: Quote[];
  quoteSeed: number;
  todaySessions: number;
  todayMinutes: number;
  dailyGoalSessions: number;
  last7Days: Last7DayBar[];
  showQuote: boolean;
  showGoal: boolean;
  showChart: boolean;
}

const GOAL_RING_SIZE = 74;
const GOAL_RING_STROKE = 7;
const GOAL_RING_RADIUS = (GOAL_RING_SIZE - GOAL_RING_STROKE) / 2;
const GOAL_RING_CIRCUMFERENCE = 2 * Math.PI * GOAL_RING_RADIUS;

export const WidgetsPanel = memo(function WidgetsPanel({
  quotes,
  quoteSeed,
  todaySessions,
  todayMinutes,
  dailyGoalSessions,
  last7Days,
  showQuote,
  showGoal,
  showChart,
}: WidgetsPanelProps) {
  const [quoteOffset, setQuoteOffset] = useState(0);
  const [compactMode, setCompactMode] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-height: 780px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-height: 780px)');
    const onChange = (e: MediaQueryListEvent) => setCompactMode(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const enabledTabs: { id: WidgetId; label: string }[] = [];
  if (showGoal) enabledTabs.push({ id: 'goal', label: 'Today' });
  if (showChart) enabledTabs.push({ id: 'chart', label: '7-Day' });
  if (showQuote) enabledTabs.push({ id: 'quote', label: 'Quote' });

  const [activeTab, setActiveTab] = useState<WidgetId>(enabledTabs[0]?.id ?? 'goal');

  useEffect(() => {
    if (enabledTabs.length > 0 && !enabledTabs.some((t) => t.id === activeTab)) {
      setActiveTab(enabledTabs[0].id);
    }
  }, [activeTab, showGoal, showChart, showQuote]);

  if (enabledTabs.length === 0) return null;

  const qIdx = pickQuoteIndex(quotes.length, quoteSeed + quoteOffset);
  const activeQuote = qIdx >= 0 ? quotes[qIdx] : null;

  const goalRatio =
    dailyGoalSessions > 0 ? Math.min(1, Math.max(0, todaySessions / dailyGoalSessions)) : 0;
  const goalDashoffset = GOAL_RING_CIRCUMFERENCE * (1 - goalRatio);
  const maxBarMinutes = Math.max(25, ...last7Days.map((d) => d.minutes));

  const renderQuote = () => (
    <div className="widget-item widget-quote" aria-label="Quote of the session">
      <div className="widget-label-row">
        <span className="widget-label">Quote</span>
        {quotes.length > 1 && (
          <button
            type="button"
            className="widget-link-btn"
            onClick={() => setQuoteOffset((prev) => prev + 1)}
          >
            Next
          </button>
        )}
      </div>
      <blockquote className="quote-text">
        {activeQuote ? `“${activeQuote.text}”` : 'Add quotes in Settings → Goals.'}
      </blockquote>
    </div>
  );

  const renderGoal = () => (
    <div className="widget-item widget-goal" aria-label="Today's focus goal">
      <div className="goal-ring-wrap">
        <svg width={GOAL_RING_SIZE} height={GOAL_RING_SIZE} viewBox={`0 0 ${GOAL_RING_SIZE} ${GOAL_RING_SIZE}`} className="ring-svg" aria-hidden="true">
          <circle
            className="ring-track"
            cx={GOAL_RING_SIZE / 2}
            cy={GOAL_RING_SIZE / 2}
            r={GOAL_RING_RADIUS}
            strokeWidth={GOAL_RING_STROKE}
          />
          <circle
            className="ring-progress"
            cx={GOAL_RING_SIZE / 2}
            cy={GOAL_RING_SIZE / 2}
            r={GOAL_RING_RADIUS}
            strokeWidth={GOAL_RING_STROKE}
            strokeDasharray={GOAL_RING_CIRCUMFERENCE}
            strokeDashoffset={goalDashoffset}
          />
        </svg>
        <span className="goal-ring-text">
          {todaySessions}/{dailyGoalSessions}
        </span>
      </div>
      <div className="goal-meta">
        <span className="widget-label">Daily goal</span>
        <span className="goal-sub">
          {todaySessions >= dailyGoalSessions
            ? 'Goal reached!'
            : `${Math.max(0, dailyGoalSessions - todaySessions)} left today`}
        </span>
        <span className="goal-mins">{formatDurationCompact(todayMinutes)} today</span>
      </div>
    </div>
  );

  const renderChart = () => (
    <div className="widget-item widget-chart" aria-label="Last 7 days focus minutes">
      <span className="widget-label">Last 7 days</span>
      <div className="bars-wrap">
        {last7Days.map((day) => {
          const pct = day.minutes > 0 ? Math.max(8, Math.round((day.minutes / maxBarMinutes) * 100)) : 0;
          return (
            <div
              key={day.dateKey}
              className="bar-col"
              title={`${day.dateKey}: ${day.minutes}m (${day.sessions} sessions)`}
            >
              <div className="bar-track">
                <div
                  className={`bar-fill${day.isToday ? ' is-today' : ''}`}
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span className={`bar-day${day.isToday ? ' is-today' : ''}`}>{day.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderById = (id: WidgetId) => {
    if (id === 'goal') return renderGoal();
    if (id === 'chart') return renderChart();
    return renderQuote();
  };

  if (compactMode) {
    return (
      <section className="card widgets-panel is-compact" aria-label="Focus widgets">
        {enabledTabs.length > 1 && (
          <div className="widget-tabs" role="tablist" aria-label="Widgets">
            {enabledTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className="widget-tab"
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
        <div className="widget-compact-body">{renderById(activeTab)}</div>
      </section>
    );
  }

  return (
    <section
      className={`card widgets-panel widgets-count-${enabledTabs.length}`}
      aria-label="Focus widgets"
    >
      {showGoal && renderGoal()}
      {showChart && renderChart()}
      {showQuote && renderQuote()}
    </section>
  );
});
