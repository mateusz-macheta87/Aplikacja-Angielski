import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface MathShellProps {
  title: string;
  onBack: () => void;
  totalSteps?: number;
  currentStep?: number;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export const MathShell: React.FC<MathShellProps> = ({
  title,
  onBack,
  totalSteps,
  currentStep = 0,
  rightSlot,
  children,
}) => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-12 space-y-5">
    <header className="flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={onBack}
        aria-label="Wróć do mnożenia"
        className="btn-puffy-white min-h-[46px] px-4 rounded-full inline-flex items-center gap-2 font-display font-bold text-[#3E2F2B] shrink-0"
      >
        <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        <span className="hidden sm:inline">Mnożenie</span>
      </button>
      <div className="min-w-0 text-center">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#3E2F2B] truncate">{title}</h1>
        {totalSteps ? (
          <div
            className="mt-1.5 flex justify-center gap-1.5"
            role="progressbar"
            aria-label="Postęp"
            aria-valuemin={0}
            aria-valuemax={totalSteps}
            aria-valuenow={currentStep}
          >
            {Array.from({ length: totalSteps }, (_, i) => (
              <span
                key={i}
                className={`h-2.5 rounded-full transition-all ${
                  i < currentStep
                    ? 'w-2.5 bg-[#55B373]'
                    : i === currentStep
                      ? 'w-6 bg-[#4C8EE0]'
                      : 'w-2.5 bg-[#E6D7C4]'
                }`}
              />
            ))}
          </div>
        ) : null}
      </div>
      <div className="min-w-[46px] flex justify-end shrink-0">{rightSlot}</div>
    </header>
    {children}
  </div>
);
