import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Timer } from 'lucide-react';
import {
  MultFact,
  MultProgress,
  MultQuestion,
  buildQuestions,
  starsForLightning,
} from '../../engine/multiplication';
import { playToneEffect, speakMathClips, stopSpeaking } from '../../engine/audioEngine';
import { STORYBOOK_ART } from '../../data/storybookArt';
import { StorybookCelebrationCard } from '../storybook/StorybookCelebrationCard';
import { MathShell } from './MathShell';

const ROUND_SECONDS = 60;

interface MathLightningViewProps {
  pool: MultFact[];
  progress: MultProgress;
  soundEffectsEnabled: boolean;
  equippedAccessories: string[];
  onAnswer: (factKey: string, correct: boolean) => void;
  onFinish: (score: number, stars: number) => void;
  onBack: () => void;
}

export const MathLightningView: React.FC<MathLightningViewProps> = ({
  pool,
  progress,
  soundEffectsEnabled,
  equippedAccessories,
  onAnswer,
  onFinish,
  onBack,
}) => {
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [question, setQuestion] = useState<MultQuestion | null>(null);
  const [flash, setFlash] = useState<{ value: number; ok: boolean } | null>(null);
  const scoreRef = useRef(0);
  const bestBefore = useRef(progress.bestLightning);
  const lastKey = useRef('');
  const flashTimerRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  const soundRef = useRef(soundEffectsEnabled);
  const poolRef = useRef(pool);
  const progressRef = useRef(progress);

  runningRef.current = running;
  onFinishRef.current = onFinish;
  soundRef.current = soundEffectsEnabled;
  poolRef.current = pool;
  progressRef.current = progress;

  useEffect(
    () => () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      stopSpeaking();
    },
    []
  );

  const nextQuestion = () => {
    const activePool = poolRef.current;
    const activeProgress = progressRef.current;
    let q = buildQuestions(activePool, activeProgress, 1, Math.random, { withChoices: true })[0];
    if (q && q.fact.key === lastKey.current && activePool.length > 1) {
      q = buildQuestions(activePool, activeProgress, 1, Math.random, { withChoices: true })[0];
    }
    lastKey.current = q?.fact.key ?? '';
    setQuestion(q ?? null);
  };

  const start = () => {
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    stopSpeaking();
    playToneEffect('tap', soundEffectsEnabled);
    scoreRef.current = 0;
    bestBefore.current = progress.bestLightning;
    runningRef.current = true;
    setScore(0);
    setTimeLeft(ROUND_SECONDS);
    setDone(false);
    setFlash(null);
    setRunning(true);
    nextQuestion();
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => (t <= 1 ? 0 : t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!running || done || timeLeft > 0) return;
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    runningRef.current = false;
    setRunning(false);
    setDone(true);
    const final = scoreRef.current;
    onFinishRef.current(final, starsForLightning(final));
    playToneEffect('fanfare', soundRef.current);
    if (soundRef.current) {
      const [clip, text] =
        final > bestBefore.current
          ? ['lightning:record', 'Nowy rekord!']
          : starsForLightning(final) > 0
            ? ['lightning:fast', 'Super szybko!']
            : ['celebrate:try', 'Dobra próba!'];
      flashTimerRef.current = window.setTimeout(() => speakMathClips([clip], text), 700);
    }
  }, [running, done, timeLeft]);

  const choose = (value: number) => {
    if (!question || flash || !runningRef.current) return;
    const ok = value === question.answer;
    onAnswer(question.fact.key, ok);
    setFlash({ value, ok });
    if (ok) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      playToneEffect('success', soundEffectsEnabled);
    } else {
      playToneEffect('tryAgain', soundEffectsEnabled);
    }
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(
      () => {
        flashTimerRef.current = null;
        if (!runningRef.current) return;
        setFlash(null);
        nextQuestion();
      },
      ok ? 350 : 1100
    );
  };

  if (done) {
    const stars = starsForLightning(score);
    const record = score > bestBefore.current;
    return (
      <MathShell title="Błyskawica" onBack={onBack}>
        <StorybookCelebrationCard
          title={record ? 'Nowy rekord!' : stars > 0 ? 'Super szybko!' : 'Dobra rozgrzewka!'}
          subtitle={`Dobre odpowiedzi w minutę: ${score}. ${
            record ? '' : `Twój rekord: ${bestBefore.current}.`
          }`}
          starsCount={stars}
          equippedAccessories={equippedAccessories}
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  bestBefore.current = Math.max(bestBefore.current, score);
                  start();
                }}
                className="btn-puffy-white min-h-[56px] px-6 rounded-full font-display text-lg font-bold inline-flex items-center gap-2"
              >
                <RotateCcw className="w-5 h-5" aria-hidden="true" />
                Jeszcze raz
              </button>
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

  if (!running || !question) {
    return (
      <MathShell title="Błyskawica" onBack={onBack}>
        <section className="storybook-card rounded-[30px] p-7 sm:p-10 max-w-xl mx-auto text-center space-y-5">
          <div className="w-28 h-28 mx-auto rounded-3xl watercolor-frame overflow-hidden flex items-center justify-center">
            <img
              src={STORYBOOK_ART.gameLightning}
              alt="Bajkowa błyskawica z gwiazdkami"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.06]"
            />
          </div>
          <h2 className="font-display text-3xl font-bold text-[#3E2F2B]">Ile zdążysz w minutę?</h2>
          <p className="text-lg font-semibold text-[#755F51]">
            Wybieraj dobre wyniki jak najszybciej. Działania są z tabliczek, które już ćwiczysz.
          </p>
          {progress.bestLightning > 0 && (
            <p className="text-base font-bold text-[#2F6DB5]">Twój rekord: {progress.bestLightning}</p>
          )}
          <button
            type="button"
            onClick={start}
            className="btn-puffy-green min-h-[68px] px-10 rounded-full font-display text-2xl font-bold inline-flex items-center gap-3"
          >
            <Play className="w-7 h-7 fill-current" aria-hidden="true" />
            Start!
          </button>
        </section>
      </MathShell>
    );
  }

  const { fact } = question;
  return (
    <MathShell
      title="Błyskawica"
      onBack={onBack}
      rightSlot={
        <span
          className={`min-h-[46px] px-4 rounded-full inline-flex items-center gap-1.5 font-display text-lg font-bold tabular-nums border-2 ${
            timeLeft <= 10 ? 'bg-[#FDEEEA] border-[#E07A6B] text-[#B4483A]' : 'bg-white border-[#EBDAC5] text-[#3E2F2B]'
          }`}
          aria-label={`Zostało ${timeLeft} sekund`}
        >
          <Timer className="w-5 h-5" aria-hidden="true" />
          {timeLeft}
        </span>
      }
    >
      <section className="storybook-card rounded-[30px] p-5 sm:p-8 max-w-2xl mx-auto space-y-6">
        <div className="h-3 rounded-full bg-[#EFE3D3] overflow-hidden" aria-hidden="true">
          <div
            className="h-full bg-[#F2A430] transition-[width] duration-1000 ease-linear"
            style={{ width: `${(timeLeft / ROUND_SECONDS) * 100}%` }}
          />
        </div>
        <p className="text-center text-base font-extrabold text-[#2B7A47] tabular-nums" aria-live="polite">
          Punkty: {score}
        </p>
        <p className="text-center font-display text-6xl sm:text-7xl font-bold text-[#3E2F2B] tabular-nums">
          {fact.a} <span className="text-[#F2A430]">×</span> {fact.b}
        </p>
        <div className="grid grid-cols-2 gap-3">
          {(question.choices ?? []).map((c) => {
            const isAnswer = c === question.answer;
            const state = !flash
              ? 'idle'
              : flash.value === c
                ? flash.ok
                  ? 'right'
                  : 'wrong'
                : !flash.ok && isAnswer
                  ? 'reveal'
                  : 'idle';
            return (
              <button
                key={c}
                type="button"
                onClick={() => choose(c)}
                className={`min-h-[88px] rounded-3xl font-display text-4xl font-bold tabular-nums ${
                  state === 'right' || state === 'reveal'
                    ? 'btn-puffy-green'
                    : state === 'wrong'
                      ? 'bg-[#FDEEEA] border-2 border-[#E07A6B] text-[#B4483A]'
                      : 'btn-puffy-white text-[#3E2F2B]'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </section>
    </MathShell>
  );
};
