import { memo, useState } from 'react';
import type { HeatmapCell, HeatmapData, HeatmapRange } from '../types';
import { formatDurationCompact, formatTooltipDate } from '../lib/dates';

interface HeatmapProps {
  data: HeatmapData;
  range: HeatmapRange;
  availableYears: number[];
  onRangeChange: (next: HeatmapRange) => void;
}

interface TooltipState {
  cell: HeatmapCell;
  x: number;
  y: number;
}

const WEEKDAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
const LEGEND_LEVELS = [0, 1, 2, 3, 4] as const;

export const Heatmap = memo(function Heatmap({
  data,
  range,
  availableYears,
  onRangeChange,
}: HeatmapProps) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const rangeTitle =
    range === 'rolling'
      ? 'in the last year'
      : `in ${range}`;

  const sessionWord = data.totalSessions === 1 ? 'focus session' : 'focus sessions';

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    onRangeChange(val === 'rolling' ? 'rolling' : Number(val));
  };

  const showTooltip = (cell: HeatmapCell, target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    setTooltip({
      cell,
      x: rect.left + rect.width / 2,
      y: rect.top,
    });
  };

  const hideTooltip = () => setTooltip(null);

  const weekCount = data.weeks.length;
  const gridStyle = {
    '--week-count': String(weekCount),
  } as React.CSSProperties;

  return (
    <section className="card heatmap-section" aria-label="Focus activity heatmap">
      <div className="heatmap-top">
        <div className="heatmap-heading">
          <h2 className="heatmap-title">
            {data.totalSessions} {sessionWord} {rangeTitle}
          </h2>
          <p className="heatmap-subtitle">
            {formatDurationCompact(data.totalMinutes)} focused total
          </p>
        </div>

        <label className="year-select-wrap">
          <span className="sr-only">Select heatmap range</span>
          <select
            className="year-select"
            value={range === 'rolling' ? 'rolling' : String(range)}
            onChange={handleSelectChange}
          >
            <option value="rolling">Last 53 weeks</option>
            {availableYears.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="heatmap-box">
        <div className="heatmap-scroll">
          <div className="heatmap-grid-wrap" style={gridStyle}>
            {/* Month labels aligned to exact week columns */}
            <div className="heatmap-months-row">
              <div className="heatmap-weekday-spacer" aria-hidden="true" />
              <div className="heatmap-months">
                {data.monthLabels.map((m) => (
                  <span
                    key={`${m.label}-${m.weekIndex}`}
                    className="heatmap-month-label"
                    style={{ gridColumnStart: m.weekIndex + 1 }}
                  >
                    {m.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="heatmap-body">
              <div className="heatmap-weekdays" aria-hidden="true">
                {WEEKDAY_LABELS.map((label, idx) => (
                  <span key={idx} className="heatmap-weekday-label">
                    {label}
                  </span>
                ))}
              </div>

              <div
                className="heatmap-weeks"
                role="grid"
                aria-label={`Daily focus heatmap ${rangeTitle}`}
              >
                {data.weeks.map((week, wIdx) => (
                  <div key={wIdx} className="heatmap-week" role="row">
                    {week.map((cell) => {
                      const labelText = !cell.inRange
                        ? `${formatTooltipDate(cell.dateKey)}: outside range`
                        : `${formatTooltipDate(cell.dateKey)}: ${cell.minutes} min, ${cell.sessions} ${cell.sessions === 1 ? 'session' : 'sessions'}`;

                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          role="gridcell"
                          className={`heatmap-cell level-${cell.level}${!cell.inRange ? ' out-of-range' : ''}`}
                          aria-label={labelText}
                          onMouseEnter={(e) => cell.inRange && showTooltip(cell, e.currentTarget)}
                          onMouseLeave={hideTooltip}
                          onFocus={(e) => cell.inRange && showTooltip(cell, e.currentTarget)}
                          onBlur={hideTooltip}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="heatmap-legend" aria-hidden="true">
          <span>Less</span>
          {LEGEND_LEVELS.map((lvl) => (
            <span key={lvl} className={`heatmap-cell legend-cell level-${lvl}`} />
          ))}
          <span>More</span>
        </div>
      </div>

      {tooltip && (
        <div
          className="heatmap-tooltip"
          style={{ left: tooltip.x, top: tooltip.y }}
          role="tooltip"
        >
          <div className="tooltip-date">{formatTooltipDate(tooltip.cell.dateKey)}</div>
          <div className="tooltip-stats">
            {tooltip.cell.sessions === 0
              ? 'No completed sessions'
              : `${tooltip.cell.minutes} min · ${tooltip.cell.sessions} ${tooltip.cell.sessions === 1 ? 'session' : 'sessions'}`}
          </div>
          {Object.keys(tooltip.cell.labels).length > 0 && (
            <div className="tooltip-labels">
              {Object.entries(tooltip.cell.labels)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 4)
                .map(([name, mins]) => (
                  <span key={name}>
                    {name}: {Math.round(mins)}m
                  </span>
                ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
});
