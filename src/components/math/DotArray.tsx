import React from 'react';
import { dotRowsText } from '../../engine/multiplication';

interface DotArrayProps {
  rows: number;
  cols: number;
  /** Rows already "counted" are drawn solid; others faint. Default: all. */
  highlightRows?: number;
  size?: 'sm' | 'md';
  className?: string;
}

const ROW_COLORS = ['#F2A430', '#4C8EE0'];

/** a rows of b dots — the picture behind "a × b". Rows alternate colour so groups are easy to count. */
export const DotArray: React.FC<DotArrayProps> = ({
  rows,
  cols,
  highlightRows = rows,
  size = 'md',
  className = '',
}) => {
  const dot = size === 'sm' ? 'w-3 h-3' : cols > 7 ? 'w-4 h-4' : 'w-5 h-5';
  const gap = size === 'sm' ? 'gap-1' : 'gap-1.5';
  return (
    <div
      role="img"
      aria-label={dotRowsText(rows, cols)}
      className={`inline-flex flex-col ${gap} ${className}`}
    >
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className={`flex ${gap}`}>
          {Array.from({ length: cols }, (_, c) => (
            <span
              key={c}
              className={`${dot} rounded-full transition-opacity duration-300`}
              style={{
                backgroundColor: ROW_COLORS[r % 2],
                opacity: r < highlightRows ? 1 : 0.22,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
};
