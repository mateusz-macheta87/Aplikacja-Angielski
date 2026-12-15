import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Delete, Lightbulb, RotateCcw, Volume2 } from 'lucide-react';
import {
  MultFact,
  MultProgress,
  MultQuestion,
  buildFactorChoices,
  buildQuestions,
  dotRowsText,
  repeatedAdditionPrompt,
  repeatedAdditionText,
  skipCountSequence,
  answerClipKey,
  questionClipKey,
  speakableAnswer,
  speakableQuestion,
  starsForPractice,
  starsForTest,
} from '../../engine/multiplication';
import { playToneEffect, speakMathClips, stopSpeaking } from '../../engine/audioEngine';
import { MascotAvatar } from '../storybook/MascotAvatar';
import { StorybookCelebrationCard } from '../storybook/StorybookCelebrationCard';
import { DotArray } from './DotArray';
import { MathShell } from './MathShell';

export type PracticeMode = 'practice' | 'test' | 'riddle';

interface MathPracticeViewProps {
  title: string;
  mode: PracticeMode;
  pool: MultFact[];
  count: number;
  progress: MultProgress;
  soundEffectsEnabled: boolean;
  equippedAccessories: string[];
  canPlayAgain?: boolean;
  onAnswer: (factKey: string, correct: boolean, helped: boolean) => void;
  onFinish: (stars: number) => void;
  onPlayAgain: () => void;
  onBack: () => void;
}

type Phase = 'ask' | 'correct' | 'wrong';

const MAX_REQUEUES = 3;

interface QueueEntry {
  question: MultQuestion;
  isRequeue: boolean;
}

export const MathPracticeView: React.FC<MathPracticeViewProps> = ({
  title,
  mode,
  pool,
  count,
  progress,
  soundEffectsEnabled,
  equippedAccessories,
  canPlayAgain = true,
  onAnswer,
  onFinish,
  onPlayAgain,
  onBack,
}) => {
  const [queue, setQueue] = useState<QueueEntry[]>(() =>
    buildQuestions(pool, progress, count, Math.random, {
      type: mode === 'riddle' ? 'missing' : 'product',
    }).map((question) => ({ question, isRequeue: false }))
  );
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [phase, setPhase] = useState<Phase>('ask');
  const [helpOpen, setHelpOpen] = useState(false);
  const [usedHelp, setUsedHelp] = useState(false);
  const [missedThis, setMissedThis] = useState(false);
  const [wrongChoices, setWrongChoices] = useState<number[]>([]);
  const [initialMistakes, setInitialMistakes] = useState(0);
  const [requeues, setRequeues] = useState(0);
  const [finishedStars, setFinishedStars] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);
  // timers fire with the closure of the moment they were set, so read live values from refs
  const initialCountRef = useRef(queue.length);
  const initialMistakesRef = useRef(0);
  const queueLenRef = useRef(queue.length);
  queueLenRef.current = queue.length;

  const entry = queue[index];
  const question = entry?.question;
  const allowHelp = mode !== 'test';
  const finished = finishedStars !== null;
  const inputLocked =
    finished || phase === 'correct' || (mode === 'test' && phase === 'wrong');

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      stopSpeaking();
    },
    []
  );

  const goNext = useCallback(() => {
    stopSpeaking();
    setInput('');
    setPhase('ask');
    setHelpOpen(false);
    setUsedHelp(false);
    setMissedThis(false);
    setWrongChoices([]);
    if (index + 1 >= queueLenRef.current) {
      const total = initialCountRef.current;
      const m = initialMistakesRef.current;
      const stars = mode === 'test' ? starsForTest(total, total - m) : starsForPractice(total, m);
      setFinishedStars(stars);
      onFinish(stars);
      playToneEffect('fanfare', soundEffectsEnabled);
      if (soundEffectsEnabled) {
        const [clip, text] =
          stars >= 3 ? ['celebrate:3', 'Mistrzowsko!'] : stars >= 1 ? ['celebrate:ok', 'Brawo!'] : ['celebrate:try', 'Dobra próba!'];
        timerRef.current = window.setTimeout(() => speakMathClips([clip], text), 700);
      }
      return;
    }
    setIndex((i) => i + 1);
  }, [index, mode, onFinish, soundEffectsEnabled]);

  const submit = useCallback(
    (value: number) => {
      if (!entry || !question || inputLocked) return;

      if (value === question.answer) {
        if (!missedThis) onAnswer(question.fact.key, true, usedHelp);
        setPhase('correct');
        playToneEffect('success', soundEffectsEnabled);
        timerRef.current = window.setTimeout(goNext, missedThis ? 1100 : 850);
        return;
      }

      playToneEffect('tryAgain', soundEffectsEnabled);
      setInput('');
      if (mode === 'riddle') setWrongChoices((w) => [...w, value]);
      if (!missedThis) {
        onAnswer(question.fact.key, false, usedHelp);
        if (!entry.isRequeue) {
          initialMistakesRef.current += 1;
          setInitialMistakes(initialMistakesRef.current);
        }
        setMissedThis(true);
        if (mode !== 'test' && requeues < MAX_REQUEUES) {
          // the same fact comes back once more at the end of the round
          const again: MultQuestion = {
            ...question,
            choices: mode === 'riddle' ? buildFactorChoices(question.fact, Math.random) : undefined,
          };
          queueLenRef.current += 1;
          setQueue((q) => [...q, { question: again, isRequeue: true }]);
          setRequeues((r) => r + 1);
        }
      }
      setPhase('wrong');
      if (mode === 'test') {
        timerRef.current = window.setTimeout(goNext, 1800);
      } else {
        setHelpOpen(true);
        if (soundEffectsEnabled) {
          if (mode !== 'riddle') {
            speakMathClips([answerClipKey(question.fact)], speakableAnswer(question.fact));
          } else {
            speakMathClips(['riddle:almost'], 'Prawie! Policz po kolei.');
          }
        }
      }
    },
    [entry, question, inputLocked, mode, missedThis, usedHelp, onAnswer, soundEffectsEnabled, goNext, requeues]
  );

  const pressDigit = useCallback(
    (d: string) => {
      if (inputLocked) return;
      playToneEffect('tap', soundEffectsEnabled);
      setInput((prev) => (prev.length >= 2 ? prev : prev === '0' ? d : prev + d));
    },
    [inputLocked, soundEffectsEnabled]
  );

  const pressBackspace = useCallback(() => {
    if (inputLocked) return;
    setInput((p) => p.slice(0, -1));
  }, [inputLocked]);

  const confirm = useCallback(() => {
    if (inputLocked || input.length === 0) return;
    submit(Number(input));
  }, [inputLocked, input, submit]);

  // physical keyboard (iPad with keyboard, laptop)
  useEffect(() => {
    if (mode === 'riddle') return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        pressDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        pressBackspace();
      } else if (e.key === 'Enter') {
        if (
          e.target instanceof HTMLElement &&
          e.target.closest('button, a, input, select, textarea')
        ) {
          return;
        }
        confirm();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, pressDigit, pressBackspace, confirm]);

  const openHelp = () => {
    playToneEffect('tap', soundEffectsEnabled);
    setHelpOpen(true);
    setUsedHelp(true);
  };

  if (finished) {
    const initialCount = initialCountRef.current;
    const correctFirstTry = Math.max(0, initialCount - initialMistakes);
    return (
      <MathShell title={title} onBack={onBack}>
        <StorybookCelebrationCard
          title={finishedStars >= 3 ? 'Mistrzowsko!' : finishedStars >= 1 ? 'Brawo!' : 'Dobra próba!'}
          subtitle={
            mode === 'test'
              ? `Dobrze: ${correctFirstTry} z ${initialCount}.`
              : initialMistakes === 0
                ? initialCount === 1
                  ? '1 działanie bez pomyłki!'
                  : initialCount <= 4
                    ? `Wszystkie ${initialCount} działania bez pomyłki!`
                    : `Wszystkie ${initialCount} działań bez pomyłki!`
                : `Dobrze za pierwszym razem: ${correctFirstTry} z ${initialCount}. Trudne działania wrócą w powtórce.`
          }
          starsCount={finishedStars}
          equippedAccessories={equippedAccessories}
          actions={
            <>
              {canPlayAgain && (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="btn-puffy-white min-h-[56px] px-6 rounded-full font-display text-lg font-bold inline-flex items-center gap-2"
                >
                  <RotateCcw className="w-5 h-5" aria-hidden="true" />
                  Jeszcze raz
                </button>
              )}
              <button
                type="button"
                onClick={onBack}
                className="btn-puffy-green min-h-[56px] px-7 rounded-full font-display text-lg font-bold"
              >
                Wróć do mnożenia
              </button>
            </>
          }
        />
      </MathShell>
    );
  }

  if (!question) return null;
  const { fact } = question;
  const isMissing = question.type === 'missing';
  const shown =
    phase === 'correct'
      ? String(question.answer)
      : phase === 'wrong' && mode === 'test'
        ? String(question.answer)
        : input;

  const answerBox = (
    <span
      className={`inline-flex items-center justify-center min-w-[1.6em] px-2 rounded-2xl border-4 tabular-nums transition-colors ${
        phase === 'correct'
          ? 'border-[#55B373] bg-[#EAF7EE] text-[#2B7A47]'
          : phase === 'wrong' && mode === 'test'
            ? 'border-[#E07A6B] bg-[#FDEEEA] text-[#B4483A]'
            : 'border-dashed border-[#4C8EE0] bg-white text-[#2F6DB5]'
      }`}
      aria-live="polite"
    >
      {shown || (
        <span
          aria-hidden="true"
          className="inline-block w-1 h-10 sm:h-12 rounded-full bg-[#4C8EE0]/55 motion-safe:animate-pulse"
        />
      )}
    </span>
  );

  const feedback =
    phase === 'correct'
      ? missedThis
        ? `Tak! ${fact.a} × ${fact.b} = ${fact.product}`
        : 'Brawo!'
      : phase === 'wrong'
        ? mode === 'test'
          ? `Prawidłowo: ${fact.a} × ${fact.b} = ${fact.product}`
          : isMissing
            ? 'Prawie! Policz po kolei na obrazku.'
            : `Prawie! Spójrz na kropki i wpisz wynik.`
        : allowHelp
          ? 'Nie wiesz? Zajrzyj do pomocy.'
          : 'Bez podpowiedzi — dasz radę!';

  return (
    <MathShell
      title={title}
      onBack={onBack}
      totalSteps={queue.length}
      currentStep={index}
      rightSlot={
        <button
          type="button"
          onClick={() => speakMathClips([questionClipKey(question)], speakableQuestion(question))}
          aria-label="Przeczytaj działanie na głos"
          className="btn-puffy-white min-h-[46px] min-w-[46px] rounded-full flex items-center justify-center"
        >
          <Volume2 className="w-5 h-5 text-[#2F6DB5]" aria-hidden="true" />
        </button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-[1fr_minmax(300px,340px)] gap-5 items-start">
        {/* Question + help */}
        <section className="storybook-card rounded-[30px] p-5 sm:p-7 flex flex-col items-center gap-5 min-h-[340px]">
          <div className="flex items-center gap-3.5 self-stretch">
            <MascotAvatar
              size="md"
              equippedAccessories={equippedAccessories}
              mood={phase === 'correct' ? 'cheer' : phase === 'wrong' ? 'encourage' : 'thinking'}
            />
            <p
              className={`text-base sm:text-lg font-bold ${
                phase === 'correct' ? 'text-[#2B7A47]' : phase === 'wrong' ? 'text-[#B4483A]' : 'text-[#755F51]'
              }`}
            >
              {feedback}
            </p>
          </div>

          <p
            className="font-display font-bold text-[#3E2F2B] text-6xl sm:text-7xl leading-none flex items-center gap-3 sm:gap-4 tabular-nums py-2"
            aria-label={
              isMissing
                ? `${fact.a} razy ile to ${fact.product}`
                : `${fact.a} razy ${fact.b} równa się`
            }
          >
            <span>{fact.a}</span>
            <span className="text-[#F2A430]">×</span>
            {isMissing ? answerBox : <span>{fact.b}</span>}
            <span className="text-[#A89687]">=</span>
            {isMissing ? <span>{fact.product}</span> : answerBox}
          </p>

          {allowHelp && !helpOpen && (
            <button
              type="button"
              onClick={openHelp}
              className="btn-puffy-amber min-h-[52px] px-6 rounded-full font-display text-lg font-bold inline-flex items-center gap-2"
            >
              <Lightbulb className="w-5 h-5" aria-hidden="true" />
              Pokaż pomoc
            </button>
          )}

          {allowHelp && helpOpen && (
            <div className="w-full rounded-3xl bg-[#FFF8EE] border-2 border-[#F0DFC8] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
              {isMissing ? (
                <div className="flex flex-col items-center gap-3 w-full">
                  <p className="text-base font-bold text-[#3E2F2B] text-center">
                    Licz co {fact.a}, aż dojdziesz do {fact.product}. Ile razy liczysz?
                  </p>
                  <ol className="flex flex-wrap justify-center gap-2">
                    {Array.from({ length: fact.b }, (_, i) => (
                      <li
                        key={i}
                        className="min-w-[52px] rounded-2xl bg-white border-2 border-[#EBDAC5] px-2 py-1.5 text-center"
                      >
                        <span className="block text-xs font-bold text-[#755F51]">{i + 1}.</span>
                        <span className="font-display text-xl font-bold text-[#2F6DB5] tabular-nums">
                          {(i + 1) * fact.a}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : (
                <>
                  <DotArray
                    rows={fact.a}
                    cols={fact.b}
                    interactive
                    stepByStep={phase === 'ask'}
                    onRowCounted={(_r, total) => {
                      playToneEffect('tap', soundEffectsEnabled);
                      speakMathClips([`n:${total}`], String(total));
                    }}
                    className="shrink-0"
                  />
                  <div className="space-y-2 text-center sm:text-left">
                    <p className="text-base font-bold text-[#3E2F2B]">
                      {dotRowsText(fact.a, fact.b)}
                    </p>
                    <p className="font-display text-lg font-bold text-[#2F6DB5] tabular-nums break-words">
                      {phase === 'ask' ? repeatedAdditionPrompt(fact) : repeatedAdditionText(fact)}
                    </p>
                    <p className="text-xs font-semibold text-[#755F51]">
                      Stukaj rzędy koralików, żeby policzyć po {fact.b}.
                    </p>
                    {(phase === 'wrong' || phase === 'correct') && (
                      <p className="text-sm font-bold text-[#755F51] tabular-nums">
                        Licz co {fact.b}: {skipCountSequence(fact).join(', ')}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* Answer input */}
        <section aria-label="Odpowiedź" className="storybook-card rounded-[30px] p-4 sm:p-5">
          {isMissing ? (
            <div className="grid grid-cols-2 gap-3">
              {(question.choices ?? []).map((c) => {
                const isWrong = wrongChoices.includes(c);
                const isRight = phase === 'correct' && c === question.answer;
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={isWrong || phase === 'correct'}
                    onClick={() => submit(c)}
                    className={`min-h-[92px] rounded-3xl font-display text-4xl font-bold tabular-nums transition-colors ${
                      isRight
                        ? 'btn-puffy-green'
                        : isWrong
                          ? 'bg-[#F4ECE2] text-[#C9B8A6] border-2 border-[#EBDAC5]'
                          : 'btn-puffy-white text-[#3E2F2B]'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={inputLocked}
                  onClick={() => pressDigit(d)}
                  className="btn-puffy-white min-h-[68px] rounded-2xl font-display text-3xl font-bold text-[#3E2F2B] tabular-nums disabled:opacity-50"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                disabled={inputLocked}
                onClick={pressBackspace}
                aria-label="Usuń cyfrę"
                className="btn-puffy-white min-h-[68px] rounded-2xl flex items-center justify-center text-[#755F51] disabled:opacity-50"
              >
                <Delete className="w-7 h-7" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={inputLocked}
                onClick={() => pressDigit('0')}
                className="btn-puffy-white min-h-[68px] rounded-2xl font-display text-3xl font-bold text-[#3E2F2B] disabled:opacity-50"
              >
                0
              </button>
              <button
                type="button"
                onClick={confirm}
                disabled={inputLocked || input.length === 0}
                aria-label="Sprawdź"
                className="btn-puffy-green min-h-[68px] rounded-2xl flex items-center justify-center disabled:opacity-45"
              >
                <Check className="w-8 h-8" strokeWidth={3} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      </div>
    </MathShell>
  );
};
