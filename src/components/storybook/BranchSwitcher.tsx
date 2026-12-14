import React from 'react';
import { BookOpen, X } from 'lucide-react';
import type { AppBranch } from '../../types/curriculum';

interface BranchSwitcherProps {
  branch: AppBranch;
  onChange: (branch: AppBranch) => void;
}

const OPTIONS: { id: AppBranch; label: string; icon: React.ReactNode }[] = [
  { id: 'english', label: 'Angielski', icon: <BookOpen className="w-5 h-5" aria-hidden="true" /> },
  { id: 'math', label: 'Mnożenie', icon: <X className="w-5 h-5" strokeWidth={3} aria-hidden="true" /> },
];

/** Segmented control at the top of both home screens. */
export const BranchSwitcher: React.FC<BranchSwitcherProps> = ({ branch, onChange }) => (
  <nav aria-label="Wybierz przedmiot" className="flex justify-center">
    <div className="inline-flex rounded-full bg-[#F4E9DA] p-1 border-2 border-[#EBDAC5]">
      {OPTIONS.map((opt) => {
        const active = opt.id === branch;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => !active && onChange(opt.id)}
            className={`min-h-[44px] px-5 rounded-full inline-flex items-center gap-2 font-display text-base font-bold transition-colors ${
              active
                ? 'bg-white text-[#3E2F2B] shadow-[0_2px_8px_rgba(120,90,60,0.18)]'
                : 'text-[#755F51] hover:text-[#3E2F2B]'
            }`}
          >
            {opt.icon}
            {opt.label}
          </button>
        );
      })}
    </div>
  </nav>
);
