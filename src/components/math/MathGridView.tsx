import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import {
  ALL_FACTS,
  FactMastery,
  MAX_FACTOR,
  MultProgress,
  countMastered,
  getFactMastery,
  isValidFact,
  repeatedAdditionText,
  answerClipKey,
  speakableAnswer,
} from '../../engine/multiplication';
import { playToneEffect, speakMathClips } from '../../engine/audioEngine';
import { DotArray } from './DotArray';
import { MathShell } from './MathShell';

interface MathGridViewProps {
  progress: MultProgress;
  soundEffectsEnabled: boolean;
  onBack: () => void;
}

const MASTERY_STYLE: Record<FactMastery, string> = {
  new: 'bg-white text-[#3E2F2B] border-[#EBDAC5]',
  learning: 'bg-[#FFF1D6] text-[#7A4E0B] border-[#F5CF85]',
  hard: 'bg-[#FDE7E2] text-[#9E3B2E] border-[#F1B3A7]',
  mastered: 'bg-[#DDF2E3] text-[#22663B] border-[#9ED3AE]',
};

const LEGEND: { id: FactMastery; label: string }[] = [
  { id: 'mastered', label: 'Umiem' },
  { id: 'learning', label: 'Ćwiczę' },
  { id: 'hard', label: 'Trudne' },
  { id: 'new', label: 'Nowe' },
];

const RANGE = Array.from({ length: MAX_FACTOR }, (_, i) => i + 1);

export const MathGridView: React.FC<MathGridViewProps> = ({ progress, soundEffectsEnabled, onBack }) => {
  const [sel, setSel] = useState<{ a: number; b: number }>({ a: 3, b: 4 });
  const mastered = countMastered(progress);
  const selFact = { a: sel.a, b: sel.b, product: sel.a * sel.b, key: `${sel.a}x${sel.b}` };

  const pick = (a: number, b: number) => {
    playToneEffect('tap', soundEffectsEnabled);
    setSel({ a, b });
    const fact = { a, b, product: a * b, key: `${a}x${b}` };
    speakMathClips([answerClipKey(fact)], speakableAnswer(fact));
  };

  return (
    <MathShell title="Tabliczka mnożenia" onBack={onBack}>
      <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-5 items-start">
        <section className="storybook-card rounded-[30px] p-2 sm:p-4 overflow-x-auto">
          <table className="border-separate border-spacing-0.5 sm:border-spacing-1 mx-auto" aria-label="Tabliczka mnożenia do 50">
            <thead>
              <tr>
                <th className="w-7 h-7 sm:w-12 sm:h-12 font-display text-sm sm:text-lg text-[#F2A430]">×</th>
                {RANGE.map((b) => (
                  <th
                    key={b}
                    scope="col"
                    className={`w-7 h-7 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl font-display text-xs sm:text-lg font-bold ${
                      b === sel.b ? 'bg-[#4C8EE0] text-white' : 'text-[#2F6DB5]'
                    }`}
                  >
                    {b}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RANGE.map((a) => (
                <tr key={a}>
                  <th
                    scope="row"
                    className={`w-7 h-7 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl font-display text-xs sm:text-lg font-bold ${
                      a === sel.a ? 'bg-[#F2A430] text-white' : 'text-[#C27A12]'
                    }`}
                  >
                    {a}
                  </th>
                  {RANGE.map((b) => {
                    if (!isValidFact(a, b)) {
                      return (
                        <td key={b} aria-hidden="true">
                          <span className="block w-7 h-7 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-[#F4ECE2]/60" />
                        </td>
                      );
                    }
                    const m = getFactMastery(progress.facts[`${a}x${b}`]);
                    const isSel = a === sel.a && b === sel.b;
                    const inRow = a === sel.a && !isSel;
                    const inCol = b === sel.b && !isSel;
                    const cellTone = isSel
                      ? `${MASTERY_STYLE[m]} ring-4 ring-[#4C8EE0] shadow-md scale-110 relative z-10`
                      : inRow
                        ? m === 'new'
                          ? 'bg-[#FFF4DC] text-[#7A4E0B] border-[#F2C672]'
                          : `${MASTERY_STYLE[m]} ring-2 ring-[#F2A430]/60`
                        : inCol
                          ? m === 'new'
                            ? 'bg-[#EAF3FD] text-[#1F5698] border-[#9EC4F0]'
                            : `${MASTERY_STYLE[m]} ring-2 ring-[#4C8EE0]/55`
                          : MASTERY_STYLE[m];
                    return (
                      <td key={b}>
                        <button
                          type="button"
                          onClick={() => pick(a, b)}
                          aria-label={`${a} razy ${b} to ${a * b}`}
                          className={`w-7 h-7 sm:w-12 sm:h-12 min-h-0! rounded-lg sm:rounded-xl border sm:border-2 font-display text-xs sm:text-lg font-bold tabular-nums transition-all ${cellTone}`}
                        >
                          {a * b}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm font-bold text-[#755F51]">
            {LEGEND.map((l) => (
              <li key={l.id} className="inline-flex items-center gap-1.5">
                <span className={`w-4 h-4 rounded-md border-2 ${MASTERY_STYLE[l.id]}`} aria-hidden="true" />
                {l.label}
              </li>
            ))}
          </ul>
        </section>

        <section className="storybook-card rounded-[30px] p-5 sm:p-6 flex flex-col items-center gap-4 text-center lg:sticky lg:top-4">
          <p className="text-sm font-extrabold uppercase tracking-wider text-[#2B7A47] tabular-nums">
            Umiesz {mastered} z {ALL_FACTS.length} działań
          </p>
          <p className="font-display text-5xl font-bold text-[#3E2F2B] tabular-nums">
            {sel.a} <span className="text-[#F2A430]">×</span> {sel.b} = {sel.a * sel.b}
          </p>
          <DotArray
            rows={sel.a}
            cols={sel.b}
            interactive
            onRowCounted={(_r, total) => {
              playToneEffect('tap', soundEffectsEnabled);
              speakMathClips([`n:${total}`], String(total));
            }}
          />
          <p className="font-display text-lg font-bold text-[#2F6DB5] tabular-nums break-words max-w-full">
            {repeatedAdditionText(selFact)}
          </p>
          {sel.a !== sel.b && (
            <p className="text-base font-bold text-[#755F51] tabular-nums">
              Tak samo: {sel.b} × {sel.a} = {sel.a * sel.b}
            </p>
          )}
          <button
            type="button"
            onClick={() => pick(sel.a, sel.b)}
            className="btn-puffy-white min-h-[48px] px-5 rounded-full font-bold inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5 text-[#2F6DB5]" aria-hidden="true" />
            Posłuchaj
          </button>
          <p className="text-sm font-semibold text-[#755F51]">Dotknij dowolnej liczby w tabelce.</p>
        </section>
      </div>
    </MathShell>
  );
};
