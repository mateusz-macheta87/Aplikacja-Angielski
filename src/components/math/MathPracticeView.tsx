import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Delete, Lightbulb, RotateCcw, Volume2, X } from 'lucide-react';
import {
  MultFact,
  MultProgress,
  MultQuestion,
  buildQuestions,
  decodeFactChoice,
  makeQuestion,
  questionClipKeys,
  dotRowsText,
  repeatedAdditionPrompt,
  repeatedAdditionText,
  skipCountSequence,
  answerClipKey,
  speakableAnswer,
  speakableQuestion,
  starsForPractice,
  starsForTest,
} from '../../engine/multiplication';
import { playToneEffect, speakMathClips, stopSpeaking } from '../../engine/audioEngine';
import { STORY_TEMPLATES, storySentences } from '../../data/mathStories';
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

/** How the child answers: keypad, number tiles, ✓/✗ or multiplication tiles. */
type InputKind = 'keypad' | 'tiles' | 'truefalse' | 'facts';

function inputKindOf(q: MultQuestion): InputKind {
  if (q.type === 'missing' || q.type === 'dots') return 'tiles';
  if (q.type === 'truefalse') return 'truefalse';
  if (q.type === 'addition') return 'facts';
  return 'keypad';
}

/** Question types that read their instruction aloud when they appear. */
const NARRATED_TYPES = new Set(['dots', 'truefalse', 'sequence', 'addition', 'story']);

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
      mix: mode === 'riddle' ? 'missing' : mode === 'test' ? 'test' : 'varied',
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
  const kind: InputKind = question ? inputKindOf(question) : 'keypad';
  // the bead question is its own help: the child taps the rows to count
  const allowHelp = mode !== 'test' && question?.type !== 'dots';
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
      if (inputKindOf(question) !== 'keypad') setWrongChoices((w) => [...w, value]);
      if (!missedThis) {
        onAnswer(question.fact.key, false, usedHelp);
        if (!entry.isRequeue) {
          initialMistakesRef.current += 1;
          setInitialMistakes(initialMistakesRef.current);
        }
        setMissedThis(true);
        if (mode !== 'test' && requeues < MAX_REQUEUES) {
          // the same fact comes back once more at the end of the round
          const again: MultQuestion = makeQuestion(question.fact, question.type, Math.random);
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
          if (mode === 'riddle' || question.type === 'dots' || question.type === 'addition') {
            speakMathClips(['riddle:almost'], 'Prawie! Policz po kolei.');
          } else {
            speakMathClips([answerClipKey(question.fact)], speakableAnswer(question.fact));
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

  // new kinds of questions read their instruction (or the story) aloud
  useEffect(() => {
    if (finished || !question || !soundEffectsEnabled || !NARRATED_TYPES.has(question.type)) return;
    const t = window.setTimeout(
      () => speakMathClips(questionClipKeys(question), speakableQuestion(question)),
      250
    );
    return () => window.clearTimeout(t);
  }, [finished, question, soundEffectsEnabled]);

  // physical keyboard (iPad with keyboard, laptop)
  useEffect(() => {
    if (kind !== 'keypad') return;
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
  }, [kind, pressDigit, pressBackspace, confirm]);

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
  const revealed = phase === 'correct' || (phase === 'wrong' && mode === 'test');
  const shown = revealed ? String(question.answer) : input;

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

  const equation = `${fact.a} × ${fact.b} = ${fact.product}`;

  const askHint: Record<MultQuestion['type'], string> = {
    product: 'Nie wiesz? Zajrzyj do pomocy.',
    missing: 'Nie wiesz? Zajrzyj do pomocy.',
    dots: 'Stukaj rzędy, żeby policzyć koraliki.',
    truefalse: 'Prawda czy fałsz?',
    sequence: `Licz co ${fact.b}. Która liczba się schowała?`,
    addition: 'Ile razy dodajemy tę samą liczbę?',
    story: 'Posłuchaj historyjki i policz.',
  };
  const wrongHint: Record<MultQuestion['type'], string> = {
    product: 'Prawie! Spójrz na kropki i wpisz wynik.',
    missing: 'Prawie! Policz po kolei na obrazku.',
    dots: 'Prawie! Stukaj rzędy po kolei.',
    truefalse: `Prawie! ${equation}`,
    sequence: `Prawie! Licz co ${fact.b}.`,
    addition: `Prawie! Policz, ile razy jest ${fact.b}.`,
    story: 'Prawie! Zajrzyj do pomocy.',
  };

  const feedback =
    phase === 'correct'
      ? missedThis
        ? `Tak! ${equation}`
        : 'Brawo!'
      : phase === 'wrong'
        ? mode === 'test'
          ? `Prawidłowo: ${equation}`
          : wrongHint[question.type]
        : mode === 'test'
          ? question.type === 'truefalse'
            ? 'Prawda czy fałsz?'
            : 'Bez podpowiedzi — dasz radę!'
          : askHint[question.type];

  const bigText = 'font-display font-bold text-[#3E2F2B] leading-none tabular-nums';

  let questionBody: React.ReactNode;
  switch (question.type) {
    case 'dots':
      questionBody = (
        <div className="flex flex-col items-center gap-3">
          <DotArray
            key={index}
            rows={fact.a}
            cols={fact.b}
            interactive
            stepByStep={phase === 'ask'}
            onRowCounted={(_r, total) => {
              playToneEffect('tap', soundEffectsEnabled);
              speakMathClips([`n:${total}`], String(total));
            }}
          />
          <p
            className={`${bigText} ${phase === 'correct' ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl text-[#2F6DB5]'}`}
            aria-live="polite"
          >
            {phase === 'correct' ? equation : 'Ile jest koralików?'}
          </p>
        </div>
      );
      break;
    case 'truefalse':
      questionBody = (
        <div className="flex flex-col items-center gap-3">
          <p
            className={`${bigText} text-6xl sm:text-7xl flex items-center gap-3 sm:gap-4 py-2`}
            aria-label={`${fact.a} razy ${fact.b} równa się ${question.shown}. Prawda czy fałsz?`}
          >
            <span>{fact.a}</span>
            <span className="text-[#F2A430]">×</span>
            <span>{fact.b}</span>
            <span className="text-[#A89687]">=</span>
            <span
              className={
                revealed && question.answer === 0 ? 'line-through decoration-[#E07A6B] text-[#B4483A]' : ''
              }
            >
              {question.shown}
            </span>
          </p>
          {revealed && question.answer === 0 && (
            <p className={`${bigText} text-4xl text-[#2B7A47]`}>{equation}</p>
          )}
        </div>
      );
      break;
    case 'sequence':
      questionBody = (
        <div className="flex flex-col items-center gap-3.5 w-full">
          <p className="text-base sm:text-lg font-bold text-[#755F51]">Licz co {fact.b}:</p>
          <ol
            className="flex flex-wrap items-center justify-center gap-y-3 py-1"
            aria-label={`Licz co ${fact.b}: ${(question.terms ?? [])
              .map((t, i) => (i === question.gapIndex ? 'puste miejsce' : String(t)))
              .join(', ')}`}
          >
            {(question.terms ?? []).map((t, i) => (
              <li key={i} className="inline-flex items-center">
                {i === question.gapIndex ? (
                  <span className={`${bigText} text-4xl sm:text-5xl`}>{answerBox}</span>
                ) : (
                  <span
                    className={`${bigText} text-4xl sm:text-5xl min-w-[68px] sm:min-w-[78px] px-3.5 py-2.5 rounded-2xl bg-gradient-to-b from-[#FFFDF8] to-[#FBF0DC] border-2 border-[#E6CCA4] shadow-[0_3px_0_#DFBE8E] text-center`}
                  >
                    {t}
                  </span>
                )}
                {i < (question.terms ?? []).length - 1 && (
                  <span
                    aria-hidden="true"
                    className="mx-1.5 sm:mx-2 px-2 py-0.5 rounded-full bg-[#EDF5FE] border border-[#C6DDF8] text-xs font-extrabold text-[#2F6DB5] tabular-nums"
                  >
                    +{fact.b}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      );
      break;
    case 'addition':
      questionBody = (
        <div className="flex flex-col items-center gap-3 w-full">
          <p className={`${bigText} text-4xl sm:text-5xl text-center break-words max-w-full py-2`}>
            {Array.from({ length: fact.a }, () => fact.b).join(' + ')}
          </p>
          <p className="text-base sm:text-lg font-bold text-[#755F51]">
            {phase === 'correct' ? `To ${fact.a} × ${fact.b} = ${fact.product}` : 'Które mnożenie pasuje?'}
          </p>
        </div>
      );
      break;
    case 'story': {
      const story = question.story ?? 'apples';
      const template = STORY_TEMPLATES[story];
      const sentences = storySentences(story, fact.a, fact.b);
      const containerStyle =
        story === 'cookies'
          ? 'rounded-full bg-gradient-to-b from-white to-[#EEF5FD] border-2 border-[#A6C8EE] px-3 py-2 shadow-[0_3px_0_#C7DCF4,inset_0_2px_4px_rgba(255,255,255,0.9)]'
          : story === 'carrots'
            ? 'rounded-2xl bg-gradient-to-b from-[#EFF8EC] via-[#EAE3CC] to-[#DFC8A4] border-2 border-[#94C488] px-2.5 py-2 shadow-[0_3px_0_#B7D4A9]'
            : 'rounded-t-xl rounded-b-[22px] bg-gradient-to-b from-[#FFF6E3] to-[#F5DCAD] border-2 border-[#D6A662] px-2.5 py-2 shadow-[0_3px_0_#CFA05C]';
      questionBody = (
        <div className="flex flex-col items-center gap-4 w-full">
          <div className="space-y-1 text-center">
            {sentences.map((line, i) => (
              <p
                key={i}
                className={`text-lg sm:text-xl font-bold ${i === 2 ? 'text-[#2F6DB5]' : 'text-[#3E2F2B]'}`}
              >
                {line}
              </p>
            ))}
          </div>
          <ul
            className="flex flex-wrap justify-center gap-2.5 max-w-full"
            aria-label={`${fact.a} razy po ${fact.b}`}
          >
            {Array.from({ length: fact.a }, (_, g) => (
              <li
                key={g}
                className={`relative grid gap-1 text-lg sm:text-xl leading-none place-items-center ${containerStyle}`}
                style={{ gridTemplateColumns: `repeat(${Math.min(fact.b, 5)}, minmax(0, 1fr))` }}
                title={`${template.containerLabel} ${g + 1}`}
              >
                <span
                  aria-hidden="true"
                  className="absolute -top-2 -left-1.5 w-5 h-5 rounded-full bg-[#FFFDF8] border border-[#DFC7A6] text-[10px] font-extrabold text-[#755F51] flex items-center justify-center shadow-2xs tabular-nums"
                >
                  {g + 1}
                </span>
                {Array.from({ length: fact.b }, (_, k) => (
                  <span key={k} aria-hidden="true">
                    {template.itemEmoji}
                  </span>
                ))}
              </li>
            ))}
          </ul>
          <p className={`${bigText} text-5xl sm:text-6xl flex items-center gap-3`}>
            <span className="text-2xl sm:text-3xl text-[#755F51]">Razem:</span>
            {answerBox}
          </p>
        </div>
      );
      break;
    }
    default:
      questionBody = (
        <p
          className={`${bigText} text-6xl sm:text-7xl flex items-center gap-3 sm:gap-4 py-2`}
          aria-label={
            isMissing ? `${fact.a} razy ile to ${fact.product}` : `${fact.a} razy ${fact.b} równa się`
          }
        >
          <span>{fact.a}</span>
          <span className="text-[#F2A430]">×</span>
          {isMissing ? answerBox : <span>{fact.b}</span>}
          <span className="text-[#A89687]">=</span>
          {isMissing ? <span>{fact.product}</span> : answerBox}
        </p>
      );
  }

  const tileClass = (value: number) => {
    const isWrong = wrongChoices.includes(value);
    const isRight = revealed && value === question.answer;
    return {
      disabled: isWrong || inputLocked,
      className: isRight
        ? 'btn-puffy-green'
        : isWrong
          ? 'bg-[#F4ECE2] text-[#C9B8A6] border-2 border-[#EBDAC5]'
          : 'btn-puffy-white text-[#3E2F2B]',
    };
  };

  let answerPanel: React.ReactNode;
  if (kind === 'tiles' || kind === 'facts') {
    answerPanel = (
      <div className="grid grid-cols-2 gap-3">
        {(question.choices ?? []).map((c) => {
          const t = tileClass(c);
          const label =
            kind === 'facts' ? `${decodeFactChoice(c).a} × ${decodeFactChoice(c).b}` : String(c);
          return (
            <button
              key={c}
              type="button"
              disabled={t.disabled}
              onClick={() => submit(c)}
              aria-label={kind === 'facts' ? label.replace('×', 'razy') : undefined}
              className={`min-h-[92px] rounded-3xl font-display ${
                kind === 'facts' ? 'text-3xl' : 'text-4xl'
              } font-bold tabular-nums transition-colors ${t.className}`}
            >
              {label}
            </button>
          );
        })}
      </div>
    );
  } else if (kind === 'truefalse') {
    answerPanel = (
      <div className="grid grid-cols-1 gap-3">
        {[
          { value: 1, label: 'Prawda', icon: <Check className="w-8 h-8" strokeWidth={3} aria-hidden="true" /> },
          { value: 0, label: 'Fałsz', icon: <X className="w-8 h-8" strokeWidth={3} aria-hidden="true" /> },
        ].map(({ value, label, icon }) => {
          const t = tileClass(value);
          return (
            <button
              key={value}
              type="button"
              disabled={t.disabled}
              onClick={() => submit(value)}
              className={`min-h-[96px] rounded-3xl font-display text-3xl font-bold inline-flex items-center justify-center gap-3 transition-colors ${t.className}`}
            >
              {icon}
              {label}
            </button>
          );
        })}
      </div>
    );
  } else {
    answerPanel = (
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
    );
  }

  return (
    <MathShell
      title={title}
      onBack={onBack}
      totalSteps={queue.length}
      currentStep={index}
      rightSlot={
        <button
          type="button"
          onClick={() => speakMathClips(questionClipKeys(question), speakableQuestion(question))}
          aria-label="Przeczytaj zadanie na głos"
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

          {questionBody}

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
                    {question.type === 'addition' && phase === 'ask' ? (
                      <>
                        <p className="text-base font-bold text-[#3E2F2B]">
                          Policz, ile jest rzędów po {fact.b} {fact.b < 5 ? 'koraliki' : 'koralików'}.
                        </p>
                        <p className="text-xs font-semibold text-[#755F51]">
                          Stukaj rzędy koralików, żeby policzyć je po kolei.
                        </p>
                      </>
                    ) : (
                      <>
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
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* Answer input */}
        <section aria-label="Odpowiedź" className="storybook-card rounded-[30px] p-4 sm:p-5">
          {answerPanel}
        </section>
      </div>
    </MathShell>
  );
};
