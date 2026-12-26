import { memo } from 'react';
import { formatDurationCompact } from '../lib/dates';
import { CheckSquareIcon, ClockIcon, FlameIcon, TrophyIcon } from './Icons';

interface StatsRowProps {
  currentStreak: number;
  bestStreak: number;
  thisWeekMinutes: number;
  totalSessions: number;
}

export const StatsRow = memo(function StatsRow({
  currentStreak,
  bestStreak,
  thisWeekMinutes,
  totalSessions,
}: StatsRowProps) {
  const dayUnit = (n: number) => (n === 1 ? 'day' : 'days');

  return (
    <section className="stats-grid" aria-label="Focus statistics">
      <div className="card stat-card">
        <div className="stat-header">
          <span>Current streak</span>
          <FlameIcon />
        </div>
        <div className="stat-value">
          {currentStreak} <span className="stat-unit">{dayUnit(currentStreak)}</span>
        </div>
      </div>

      <div className="card stat-card">
        <div className="stat-header">
          <span>Best streak</span>
          <TrophyIcon />
        </div>
        <div className="stat-value">
          {bestStreak} <span className="stat-unit">{dayUnit(bestStreak)}</span>
        </div>
      </div>

      <div className="card stat-card">
        <div className="stat-header">
          <span>This week</span>
          <ClockIcon />
        </div>
        <div className="stat-value">{formatDurationCompact(thisWeekMinutes)}</div>
      </div>

      <div className="card stat-card">
        <div className="stat-header">
          <span>Total sessions</span>
          <CheckSquareIcon />
        </div>
        <div className="stat-value">{totalSessions}</div>
      </div>
    </section>
  );
});
