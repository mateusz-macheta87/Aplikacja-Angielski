import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { dotRowsText } from '../../engine/multiplication';

interface DotArrayProps {
  rows: number;
  cols: number;
  /** Rows already "counted" are drawn solid; others faint. Default: all. */
  highlightRows?: number;
  /** Enables Montessori row-by-row interactive skip-counting. */
  interactive?: boolean;
  /** Advances one row at a time when tapping further down before answering. */
  stepByStep?: boolean;
  onRowCounted?: (countedRows: number, runningTotal: number) => void;
  size?: 'sm' | 'md';
  className?: string;
}

const ROW_BEADS = [
  {
    bg: 'radial-gradient(circle at 32% 30%, #FFE29A 0%, #F4A938 55%, #D9820B 100%)',
    shadow: '0 2px 4px rgba(185, 110, 12, 0.30), inset 0 1px 1px rgba(255,255,255,0.65)',
    text: 'text-[#A86209]',
    rowHover: 'hover:bg-[#FFF2D4]/70',
    rowActive: 'bg-[#FFF5DF]',
  },
  {
    bg: 'radial-gradient(circle at 32% 30%, #B8D9FC 0%, #5597E6 55%, #2D6CB8 100%)',
    shadow: '0 2px 4px rgba(38, 97, 166, 0.28), inset 0 1px 1px rgba(255,255,255,0.65)',
    text: 'text-[#235DA3]',
    rowHover: 'hover:bg-[#E8F2FD]/70',
    rowActive: 'bg-[#EDF5FE]',
  },
];

/**
 * a rows of b storybook wooden beads — the visual model behind "a × b".
 * When `interactive` is true, tapping any row (or the step button) highlights
 * rows sequentially and shows the running skip-count beside each counted row.
 */
export const DotArray: React.FC<DotArrayProps> = ({
  rows,
  cols,
  highlightRows,
  interactive = false,
  stepByStep = false,
  onRowCounted,
  size = 'md',
  className = '',
}) => {
  const [steppedRows, setSteppedRows] = useState(0);

  useEffect(() => {
    setSteppedRows(0);
  }, [rows, cols]);

  const activeHighlight =
    typeof highlightRows === 'number'
      ? highlightRows
      : interactive && steppedRows > 0
        ? steppedRows
        : rows;

  const compactInteractive = interactive && rows >= 7;
  const dot =
    size === 'sm'
      ? 'w-3.5 h-3.5'
      : compactInteractive
        ? 'w-3.5 h-3.5 sm:w-4 sm:h-4'
        : cols > 7
          ? 'w-4 h-4 sm:w-5 sm:h-5'
          : 'w-5 h-5 sm:w-6 sm:h-6';
  const gap = size === 'sm' ? 'gap-1' : 'gap-1.5';

  const handleRowSelect = (targetRows: number) => {
    if (!interactive) return;
    const effectiveTarget =
      stepByStep && targetRows > steppedRows + 1 ? steppedRows + 1 : targetRows;
    const clamped = Math.max(0, Math.min(rows, effectiveTarget));
    setSteppedRows(clamped);
    if (clamped > 0) {
      onRowCounted?.(clamped, clamped * cols);
    }
  };

  const handleStepNext = () => {
    if (steppedRows >= rows) {
      setSteppedRows(0);
    } else {
      handleRowSelect(steppedRows + 1);
    }
  };

  return (
    <div className={`inline-flex flex-col items-center gap-2.5 ${className}`}>
      <div
        role={interactive ? 'group' : 'img'}
        aria-label={dotRowsText(rows, cols)}
        className={`inline-flex flex-col ${interactive ? (compactInteractive ? 'gap-0.5' : 'gap-1') : gap}`}
      >
        {Array.from({ length: rows }, (_, r) => {
          const palette = ROW_BEADS[r % 2];
          const isLit = r < activeHighlight;
          const isCounted = interactive && r < steppedRows;
          const runningSum = (r + 1) * cols;

          const beads = (
            <span className={`inline-flex items-center ${gap}`}>
              {Array.from({ length: cols }, (_, c) => (
                <span
                  key={c}
                  className={`${dot} rounded-full transition-all duration-200 ${
                    isLit ? 'scale-100 opacity-100' : 'scale-90 opacity-25'
                  }`}
                  style={{
                    background: palette.bg,
                    boxShadow: isLit ? palette.shadow : 'none',
                  }}
                />
              ))}
            </span>
          );

          if (!interactive) {
            return (
              <div key={r} className="flex items-center">
                {beads}
              </div>
            );
          }

          return (
            <button
              key={r}
              type="button"
              onClick={() => handleRowSelect(r + 1)}
              aria-label={
                isCounted
                  ? `Rząd ${r + 1}, razem ${runningSum}`
                  : `Policz rząd ${r + 1} (po ${cols})`
              }
              className={`flex items-center justify-between gap-3 px-2.5 rounded-xl transition-colors ${
                compactInteractive ? 'min-h-[30px]! sm:min-h-[34px]! py-0.5' : 'min-h-[38px]! sm:min-h-[44px]! py-1'
              } ${isCounted ? palette.rowActive : palette.rowHover}`}
            >
              {beads}
              <span
                className={`min-w-[2ch] text-right font-display text-sm sm:text-base font-bold tabular-nums transition-opacity ${
                  isCounted ? `${palette.text} opacity-100` : 'text-[#C4B29F] opacity-40'
                }`}
              >
                {isCounted ? runningSum : '·'}
              </span>
            </button>
          );
        })}
      </div>

      {interactive && rows > 1 && (
        <button
          type="button"
          onClick={handleStepNext}
          className="min-h-[44px] px-4 rounded-full bg-white border-2 border-[#EBDAC5] hover:border-[#D9BE9C] text-xs sm:text-sm font-bold text-[#3E2F2B] inline-flex items-center gap-1.5 transition-colors shadow-[0_2px_6px_rgba(120,90,60,0.08)]"
        >
          {steppedRows >= rows ? (
            <>
              <RotateCcw className="w-3.5 h-3.5 text-[#755F51]" aria-hidden="true" />
              Policz od nowa
            </>
          ) : steppedRows === 0 ? (
            `Licz po ${cols} (1 z ${rows})`
          ) : (
            `Kolejny rząd (+${cols})`
          )}
        </button>
      )}
    </div>
  );
};
