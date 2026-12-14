import React from 'react';
import {
  Check,
  Flame,
  Grid3x3,
  HelpCircle,
  Play,
  Shuffle,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  ALL_FACTS,
  MULT_STOPS,
  MultProgress,
  MultStop,
  countMastered,
  getNextMultStop,
  getStopFacts,
  getTrickyFacts,
} from '../../engine/multiplication';
import { getCurrentStreak, getLast7DaysCalendar } from '../../engine/gameEngine';
import { playToneEffect, speakMathClips } from '../../engine/audioEngine';
import type { AppBranch } from '../../types/curriculum';
import { MascotAvatar } from '../storybook/MascotAvatar';
import { BranchSwitcher } from '../storybook/BranchSwitcher';

interface MathHomeViewProps {
  progress: MultProgress;
  soundEffectsEnabled: boolean;
  equippedAccessories: string[];
  onToggleSound: () => void;
  onChangeBranch: (b: AppBranch) => void;
  onOpenStop: (stop: MultStop) => void;
  onOpenLightning: () => void;
  onOpenRiddles: () => void;
  onOpenTricky: () => void;
  onOpenGrid: () => void;
}

function StopBadge({ stop, big = false }: { stop: MultStop; big?: boolean }) {
  const size = big
    ? 'w-16 h-16 text-3xl'
    : 'w-11 h-11 text-xl sm:w-14 sm:h-14 sm:text-2xl';
  if (stop.kind === 'mixed') {
    return (
      <span className={`${size} rounded-2xl bg-[#EAF2FC] text-[#2F6DB5] flex items-center justify-center shrink-0`}>
        <Shuffle className="w-6 h-6 sm:w-7 sm:h-7" aria-hidden="true" />
      </span>
    );
  }
  if (stop.kind === 'test') {
    return (
      <span className={`${size} rounded-2xl bg-[#FFF1D6] text-[#C27A12] flex items-center justify-center shrink-0`}>
        <Trophy className="w-6 h-6 sm:w-7 sm:h-7" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      className={`${size} rounded-2xl bg-[#FFF1D6] font-display font-bold text-[#C27A12] flex items-center justify-center shrink-0 tabular-nums`}
      aria-hidden="true"
    >
      ×{stop.table}
    </span>
  );
}

export const MathHomeView: React.FC<MathHomeViewProps> = ({
  progress,
  soundEffectsEnabled,
  equippedAccessories,
  onToggleSound,
  onChangeBranch,
  onOpenStop,
  onOpenLightning,
  onOpenRiddles,
  onOpenTricky,
  onOpenGrid,
}) => {
  const nextStop = getNextMultStop(progress);
  const doneStops = MULT_STOPS.filter((s) => (progress.stopStars[s.id] || 0) > 0).length;
  const mastered = countMastered(progress);
  const tricky = getTrickyFacts(progress);
  const calendarDays = getLast7DaysCalendar(progress.completedDates);
  const streak = getCurrentStreak(progress.completedDates);

  const greet = () =>
    nextStop
      ? speakMathClips([`greet:${nextStop.id}`], `Cześć! Dziś ćwiczymy: ${nextStop.title}.`)
      : speakMathClips(['greet:done'], 'Brawo! Cała tabliczka zrobiona. Zagraj w Błyskawicę!');

  const extras = [
    {
      id: 'lightning',
      title: 'Błyskawica',
      desc: progress.bestLightning > 0 ? `Rekord: ${progress.bestLightning}` : 'Ile zdążysz w minutę?',
      icon: <Zap className="w-7 h-7 fill-[#F5A623] text-[#D9820B]" aria-hidden="true" />,
      onClick: onOpenLightning,
      disabled: false,
    },
    {
      id: 'riddles',
      title: 'Zagadki',
      desc: '3 × ? = 12',
      icon: <HelpCircle className="w-7 h-7 text-[#2F6DB5]" aria-hidden="true" />,
      onClick: onOpenRiddles,
      disabled: false,
    },
    {
      id: 'tricky',
      title: 'Trudne działania',
      desc: tricky.length > 0 ? `Do powtórki: ${tricky.length}` : 'Na razie brak — super!',
      icon: <Target className="w-7 h-7 text-[#B4483A]" aria-hidden="true" />,
      onClick: onOpenTricky,
      disabled: tricky.length === 0,
    },
    {
      id: 'grid',
      title: 'Tabliczka',
      desc: `Umiesz ${mastered} z ${ALL_FACTS.length}`,
      icon: <Grid3x3 className="w-7 h-7 text-[#2B7A47]" aria-hidden="true" />,
      onClick: onOpenGrid,
      disabled: false,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-16 space-y-6">
      <BranchSwitcher branch="math" onChange={onChangeBranch} />

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={greet}
            aria-label="Posłuchaj Iskierki"
            className="focus-visible:outline-2 focus-visible:outline-amber-500 rounded-full"
          >
            <MascotAvatar size="md" equippedAccessories={equippedAccessories} mood="happy" />
          </button>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#3E2F2B]">
              Mnożenie z Iskierką
            </h1>
            <p className="text-sm font-semibold text-[#755F51]">Tabliczka mnożenia do 50</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span
            className="min-h-[46px] px-4 rounded-full bg-[#FFFDF9] border-2 border-[#EBDAC5] inline-flex items-center gap-2 text-base font-bold text-[#3E2F2B] tabular-nums"
            aria-label={`Gwiazdki z mnożenia: ${progress.stars}`}
          >
            <Star className="w-5 h-5 fill-[#F5A623] text-[#D9820B]" aria-hidden="true" />
            {progress.stars}
          </span>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEffectsEnabled ? 'Wycisz dźwięki' : 'Włącz dźwięki'}
            className="btn-puffy-white min-h-[46px] min-w-[46px] rounded-full flex items-center justify-center"
          >
            {soundEffectsEnabled ? (
              <Volume2 className="w-5 h-5 text-[#2F6DB5]" aria-hidden="true" />
            ) : (
              <VolumeX className="w-5 h-5 text-[#A89687]" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Next step */}
      <section
        aria-labelledby="math-next-heading"
        className="rounded-[30px] border-2 border-[#CBEBD5] bg-gradient-to-br from-[#FFFDF8] to-[#F1FAF3] shadow-[0_6px_20px_rgba(62,154,91,0.08)] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[auto_1fr_minmax(280px,320px)] items-center gap-4 md:gap-6"
      >
        <div className="hidden md:block">
          {nextStop ? <StopBadge stop={nextStop} big /> : <StopBadge stop={MULT_STOPS[MULT_STOPS.length - 1]} big />}
        </div>
        <div className="min-w-0 text-center md:text-left">
          <p className="text-sm font-extrabold uppercase tracking-wider text-[#2B7A47]">
            {nextStop ? 'Następny przystanek' : 'Cała tabliczka zrobiona!'}
          </p>
          <h2 id="math-next-heading" className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#3E2F2B] leading-tight">
            {nextStop ? `${nextStop.num} · ${nextStop.title}` : 'Brawo, mistrzyni!'}
          </h2>
          <p className="mt-0.5 text-base sm:text-lg font-bold text-[#755F51]">
            {nextStop ? nextStop.description : 'Ćwicz w Błyskawicy, żeby liczyć jeszcze szybciej.'}
          </p>
          <div
            className="mt-3.5 h-3 rounded-full bg-[#E1F0E6] overflow-hidden"
            role="progressbar"
            aria-label="Opanowane działania"
            aria-valuemin={0}
            aria-valuemax={ALL_FACTS.length}
            aria-valuenow={mastered}
          >
            <div
              className="h-full rounded-full bg-[#55B373] transition-[width] duration-500"
              style={{ width: `${(mastered / ALL_FACTS.length) * 100}%` }}
            />
          </div>
          <p className="mt-1.5 text-sm font-bold text-[#755F51] tabular-nums">
            Umiesz {mastered} z {ALL_FACTS.length} działań · {doneStops} z {MULT_STOPS.length} przystanków
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-3">
          <button
            type="button"
            onClick={() => {
              playToneEffect('tap', soundEffectsEnabled);
              if (nextStop) onOpenStop(nextStop);
              else onOpenLightning();
            }}
            className="btn-puffy-green min-h-[72px] rounded-full font-display text-2xl font-bold inline-flex items-center justify-center gap-3"
          >
            <Play className="w-7 h-7 fill-current" aria-hidden="true" />
            {nextStop ? 'Graj dalej' : 'Błyskawica'}
          </button>
          <div
            className="flex items-center justify-center gap-2"
            aria-label={`Seria: ${streak} ${streak === 1 ? 'dzień' : 'dni'} z rzędu`}
          >
            <Flame
              className={`w-5 h-5 ${streak > 0 ? 'fill-[#F5A623] text-[#D9820B]' : 'text-[#C9B8A6]'}`}
              aria-hidden="true"
            />
            <span className="text-sm font-extrabold text-[#3E2F2B] tabular-nums whitespace-nowrap">
              {streak} {streak === 1 ? 'dzień' : 'dni'}
            </span>
            <span className="flex gap-1" aria-hidden="true">
              {calendarDays.map((day) => (
                <span
                  key={day.dateKey}
                  className={`w-3 h-3 rounded-full ${
                    day.isDone ? 'bg-[#F5A623]' : day.isToday ? 'bg-white ring-2 ring-[#2F6DB5]' : 'bg-[#E6D7C4]'
                  }`}
                />
              ))}
            </span>
          </div>
        </div>
      </section>

      {/* Stops */}
      <section aria-labelledby="math-stops-heading" className="space-y-3">
        <h2 id="math-stops-heading" className="font-display text-xl font-bold text-[#3E2F2B]">
          Przystanki tabliczki
        </h2>
        <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {MULT_STOPS.map((stop) => {
            const stars = progress.stopStars[stop.id] || 0;
            const isCurrent = nextStop?.id === stop.id;
            const facts = getStopFacts(stop);
            const stopMastered = stop.kind === 'table' ? countMastered(progress, facts) : null;
            return (
              <li key={stop.id} className={stop.kind === 'test' ? 'col-span-2 sm:col-span-1' : ''}>
                <button
                  type="button"
                  onClick={() => {
                    playToneEffect('tap', soundEffectsEnabled);
                    onOpenStop(stop);
                  }}
                  aria-label={`${stop.num}. ${stop.title}${stars ? `, ${stars} na 3 gwiazdki` : ''}${isCurrent ? ', tu jesteś' : ''}`}
                  className={`relative w-full h-full min-h-[96px] rounded-3xl p-3 sm:p-3.5 flex items-center gap-2.5 sm:gap-3 text-left border-2 transition-transform active:translate-y-0.5 ${
                    isCurrent
                      ? 'bg-white border-[#55B373] shadow-[0_0_0_4px_rgba(85,179,115,0.18)]'
                      : stars > 0
                        ? 'bg-[#F6FBF7] border-[#CBEBD5]'
                        : 'bg-[#FFFDF9] border-[#EBDAC5]'
                  }`}
                >
                  {isCurrent && (
                    <span className="absolute -top-2.5 left-3 rounded-full bg-[#55B373] px-2.5 py-0.5 text-xs font-extrabold text-white">
                      Tu jesteś!
                    </span>
                  )}
                  <StopBadge stop={stop} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base sm:text-lg font-bold text-[#3E2F2B] leading-tight">
                      {stop.title}
                    </span>
                    <span className="mt-1 flex items-center gap-0.5" aria-hidden="true">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${s <= stars ? 'fill-[#F5A623] text-[#D9820B]' : 'text-[#E0D0BC]'}`}
                        />
                      ))}
                    </span>
                    {stopMastered !== null && (
                      <span className="mt-0.5 block text-xs font-bold text-[#755F51] tabular-nums">
                        {stopMastered}/{facts.length} umiem
                      </span>
                    )}
                  </span>
                  {stars > 0 && (
                    <Check className="w-5 h-5 text-[#2B7A47] shrink-0 self-start" strokeWidth={3} aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Extra games */}
      <section aria-labelledby="math-extra-heading" className="space-y-3">
        <h2 id="math-extra-heading" className="font-display text-xl font-bold text-[#3E2F2B]">
          Gry i pomoce
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {extras.map((x) => (
            <button
              key={x.id}
              type="button"
              disabled={x.disabled}
              onClick={() => {
                playToneEffect('tap', soundEffectsEnabled);
                x.onClick();
              }}
              className="storybook-card rounded-3xl p-4 min-h-[104px] flex flex-col items-start gap-2 text-left disabled:opacity-55 active:translate-y-0.5 transition-transform"
            >
              {x.icon}
              <span className="font-display text-lg font-bold text-[#3E2F2B] leading-tight">{x.title}</span>
              <span className="text-sm font-bold text-[#755F51] tabular-nums">{x.desc}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
