import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Flame,
  Gift,
  Lock,
  Play,
  Star,
  Volume2,
  VolumeX,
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
import {
  formatStarsPl,
  getCurrentStreak,
  getLast7DaysCalendar,
} from '../../engine/gameEngine';
import { playToneEffect, speakMathClips } from '../../engine/audioEngine';
import { HOUSE_STAGE_ART_MAP, STORYBOOK_ART } from '../../data/storybookArt';
import {
  HOUSE_CATALOG,
  getActiveHouseStageId,
  getClaimableHouseItems,
} from '../../data/mathHouseCatalog';
import type { AppBranch } from '../../types/curriculum';
import { MascotAvatar } from '../storybook/MascotAvatar';
import { BranchSwitcher } from '../storybook/BranchSwitcher';

interface MathHomeViewProps {
  progress: MultProgress;
  availableStars: number;
  soundEffectsEnabled: boolean;
  equippedAccessories: string[];
  onToggleSound: () => void;
  onChangeBranch: (b: AppBranch) => void;
  onOpenStop: (stop: MultStop) => void;
  onOpenLightning: () => void;
  onOpenRiddles: () => void;
  onOpenTricky: () => void;
  onOpenGrid: () => void;
  onOpenHouse: () => void;
  onOpenWardrobe: () => void;
  onOpenParent: () => void;
}

function getTableBadgeTone(table?: number): string {
  if (table === 2 || table === 10 || table === 5) {
    return 'bg-gradient-to-br from-[#FFF6E3] to-[#FDE7BC] text-[#A86209] border-[#F2D191]';
  }
  if (table === 3 || table === 4 || table === 6) {
    return 'bg-gradient-to-br from-[#EDF5FE] to-[#DCEBFC] text-[#235DA3] border-[#BBD6F7]';
  }
  return 'bg-gradient-to-br from-[#FDF0EC] to-[#FADFD7] text-[#9E3D2F] border-[#F0BEB0]';
}

function StopBadge({ stop }: { stop: MultStop }) {
  if (stop.kind === 'mixed') {
    return (
      <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl watercolor-frame overflow-hidden flex items-center justify-center shrink-0">
        <img
          src={STORYBOOK_ART.mathMixed}
          alt="Bajkowy woreczek z klockami do mieszanki tabliczek"
          referrerPolicy="no-referrer"
          loading="lazy"
          className="w-full h-full object-cover scale-[1.06]"
        />
      </span>
    );
  }
  if (stop.kind === 'test') {
    return (
      <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl watercolor-frame overflow-hidden flex items-center justify-center shrink-0">
        <img
          src={STORYBOOK_ART.stopTrophy}
          alt="Złoty puchar Wielkiego sprawdzianu"
          referrerPolicy="no-referrer"
          loading="lazy"
          className="w-full h-full object-cover scale-[1.06]"
        />
      </span>
    );
  }
  return (
    <span
      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border-2 font-display text-xl sm:text-2xl font-bold flex items-center justify-center shrink-0 tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] ${getTableBadgeTone(
        stop.table
      )}`}
      aria-hidden="true"
    >
      ×{stop.table}
    </span>
  );
}

export const MathHomeView: React.FC<MathHomeViewProps> = ({
  progress,
  availableStars,
  soundEffectsEnabled,
  equippedAccessories,
  onToggleSound,
  onChangeBranch,
  onOpenStop,
  onOpenLightning,
  onOpenRiddles,
  onOpenTricky,
  onOpenGrid,
  onOpenHouse,
  onOpenWardrobe,
  onOpenParent,
}) => {
  const [holdProgress, setHoldProgress] = useState(0);
  const [holdHintVisible, setHoldHintVisible] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdHintTimerRef = useRef<number | null>(null);
  const holdCompletedRef = useRef(false);

  const nextStop = getNextMultStop(progress);
  const doneStops = MULT_STOPS.filter((s) => (progress.stopStars[s.id] || 0) > 0).length;
  const mastered = countMastered(progress);
  const tricky = getTrickyFacts(progress);
  const calendarDays = getLast7DaysCalendar(progress.completedDates);
  const streak = getCurrentStreak(progress.completedDates);
  const claimableHouseItems = getClaimableHouseItems(progress);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) clearInterval(holdTimerRef.current);
      if (holdHintTimerRef.current !== null) clearTimeout(holdHintTimerRef.current);
    };
  }, []);

  const startParentHold = () => {
    if (holdTimerRef.current !== null) return;
    holdCompletedRef.current = false;
    setHoldHintVisible(false);
    setHoldProgress(12);
    const start = Date.now();
    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.round((elapsed / 1200) * 100));
      setHoldProgress(pct);
      if (pct >= 100) {
        holdCompletedRef.current = true;
        stopParentHold(false);
        onOpenParent();
      }
    }, 60);
  };

  const stopParentHold = (showHintIfIncomplete = true) => {
    const wasHolding = holdTimerRef.current !== null;
    if (holdTimerRef.current !== null) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
    if (showHintIfIncomplete && wasHolding && !holdCompletedRef.current) {
      setHoldHintVisible(true);
      if (holdHintTimerRef.current !== null) clearTimeout(holdHintTimerRef.current);
      holdHintTimerRef.current = window.setTimeout(() => setHoldHintVisible(false), 2400);
    }
  };

  const greet = () => {
    playToneEffect('tap', soundEffectsEnabled);
    if (nextStop) {
      speakMathClips(
        [`greet:${nextStop.id}`, 'greet:go'],
        `Cześć! Dziś ćwiczymy: ${nextStop.title}. Kliknij Graj dalej!`
      );
    } else {
      speakMathClips(['greet:done'], 'Brawo! Cała tabliczka zrobiona. Zagraj w Błyskawicę!');
    }
  };

  const extras = [
    {
      id: 'lightning',
      title: 'Błyskawica',
      desc:
        progress.bestLightning > 0
          ? `Rekord: ${progress.bestLightning} pkt w minutę!`
          : 'Ile zdążysz w minutę?',
      imgSrc: STORYBOOK_ART.gameLightning,
      imgAlt: 'Bajkowa błyskawica z gwiazdkami',
      onClick: onOpenLightning,
      disabled: false,
    },
    {
      id: 'riddles',
      title: 'Zagadki',
      desc: 'Zgadnij brakującą liczbę (3 × ? = 12)',
      imgSrc: STORYBOOK_ART.mathRiddles,
      imgAlt: 'Bajkowa sówka na skrzyneczce z pytajnikiem',
      onClick: onOpenRiddles,
      disabled: false,
    },
    {
      id: 'tricky',
      title: 'Trudne działania',
      desc: tricky.length > 0 ? `Do powtórki: ${tricky.length}` : 'Na razie brak — super!',
      imgSrc: STORYBOOK_ART.mathTarget,
      imgAlt: 'Drewniana tarcza z trafioną strzałką',
      onClick: onOpenTricky,
      disabled: tricky.length === 0,
    },
    {
      id: 'grid',
      title: 'Tabliczka mnożenia',
      desc: `Umiesz ${mastered} z ${ALL_FACTS.length} działań`,
      imgSrc: STORYBOOK_ART.mathAbacus,
      imgAlt: 'Bajkowe drewniane liczydło z kolorowymi koralikami',
      onClick: onOpenGrid,
      disabled: false,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-16 space-y-6">
      <BranchSwitcher branch="math" onChange={onChangeBranch} />

      {/* 1. Cozy Storybook Header */}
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
            <p className="text-sm font-semibold text-[#755F51]">
              Matematyka · klasa 2 · tabliczka mnożenia do 65
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playToneEffect('tap', soundEffectsEnabled);
              onOpenHouse();
            }}
            aria-label={`Masz ${availableStars} gwiazdek do wydania w Domku Iskierki`}
            className="btn-puffy-white min-h-[46px] px-4 py-2 rounded-full inline-flex items-center gap-2 text-sm font-bold text-[#3E2F2B] whitespace-nowrap shrink-0 tabular-nums"
          >
            <Star className="w-5 h-5 fill-[#F5A623] text-[#D9820B]" aria-hidden="true" />
            <span className="text-base">{availableStars}</span>
          </button>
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

      {/* 2. Storybook Next-Stop Hero Card with Iskierka */}
      <section
        aria-labelledby="math-next-heading"
        className="rounded-[30px] border-2 border-[#CBEBD5] bg-gradient-to-br from-[#FFFDF8] to-[#F1FAF3] shadow-[0_6px_20px_rgba(62,154,91,0.08)] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[auto_1fr_minmax(280px,320px)] items-center gap-4 md:gap-6"
      >
        <button
          type="button"
          onClick={greet}
          aria-label="Posłuchaj powitania Iskierki"
          className="hidden md:flex justify-center rounded-3xl focus-visible:outline-2 focus-visible:outline-amber-500"
        >
          <MascotAvatar
            variant="stage"
            equippedAccessories={equippedAccessories}
            className="w-40! h-40! sm:w-40! sm:h-40! -my-3"
          />
        </button>

        <div className="min-w-0 text-center md:text-left">
          <p className="text-sm font-extrabold uppercase tracking-wider text-[#2B7A47]">
            {nextStop ? 'Następny przystanek' : 'Cała tabliczka zrobiona!'}
          </p>
          <h2
            id="math-next-heading"
            className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#3E2F2B] leading-tight"
          >
            {nextStop ? `${nextStop.num} · ${nextStop.title}` : 'Brawo, mistrzyni!'}
          </h2>
          <p className="mt-0.5 text-base sm:text-lg font-bold text-[#755F51]">
            {nextStop
              ? nextStop.description
              : 'Ćwicz w Błyskawicy, żeby liczyć jeszcze szybciej.'}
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
                    day.isDone
                      ? 'bg-[#F5A623]'
                      : day.isToday
                        ? 'bg-white ring-2 ring-[#2F6DB5]'
                        : 'bg-[#E6D7C4]'
                  }`}
                />
              ))}
            </span>
          </div>
        </div>
      </section>

      {/* 3. Przystanki tabliczki (11 stops, Wielki sprawdzian spans 2 cols on lg for a full 12-cell grid) */}
      <section aria-labelledby="math-stops-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="math-stops-heading" className="font-display text-2xl font-bold text-[#3E2F2B]">
            Przystanki tabliczki
          </h2>
          <p className="text-sm font-semibold text-[#755F51]">
            Wybierz dowolną tabliczkę lub idź po kolei
          </p>
        </div>

        <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {MULT_STOPS.map((stop) => {
            const stars = progress.stopStars[stop.id] || 0;
            const isCurrent = nextStop?.id === stop.id;
            const isTest = stop.kind === 'test';
            const facts = getStopFacts(stop);
            const stopMastered = stop.kind === 'table' ? countMastered(progress, facts) : null;
            return (
              <li
                key={stop.id}
                className={isTest ? 'col-span-2 sm:col-span-2 lg:col-span-2' : ''}
              >
                <button
                  type="button"
                  onClick={() => {
                    playToneEffect('tap', soundEffectsEnabled);
                    onOpenStop(stop);
                  }}
                  aria-label={`${stop.num}. ${stop.title}${
                    stars ? `, ${stars} na 3 gwiazdki` : ''
                  }${isCurrent ? ', tu jesteś' : ''}`}
                  className={`relative w-full h-full min-h-[100px] rounded-[26px] p-3.5 sm:p-4 flex items-center gap-3 text-left border-2 transition-all hover:-translate-y-0.5 active:translate-y-0 ${
                    isCurrent
                      ? 'bg-white border-[#55B373] shadow-[0_0_0_4px_rgba(85,179,115,0.18),0_6px_16px_rgba(62,154,91,0.12)]'
                      : isTest
                        ? 'bg-gradient-to-br from-[#FFFDF7] to-[#FFF4DB] border-[#E6C57B] hover:border-[#D9AE54] shadow-[0_4px_14px_rgba(180,125,40,0.08)]'
                        : stars > 0
                          ? 'bg-[#F6FBF7] border-[#CBEBD5] hover:border-[#9AD4AE]'
                          : 'bg-[#FFFDF9] border-[#EBDAC5] hover:border-[#DFC29D] shadow-[0_3px_10px_rgba(120,90,60,0.05)]'
                  }`}
                >
                  {isCurrent && (
                    <span className="absolute -top-2.5 left-3.5 rounded-full bg-[#55B373] px-2.5 py-0.5 text-xs font-extrabold text-white shadow-sm">
                      Tu jesteś!
                    </span>
                  )}
                  <StopBadge stop={stop} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base sm:text-lg font-bold text-[#3E2F2B] leading-tight">
                      {stop.title}
                    </span>
                    {isTest && (
                      <span className="mt-0.5 block text-xs sm:text-sm font-semibold text-[#7A5D2E]">
                        {stop.description}
                      </span>
                    )}
                    <span className="mt-1 flex items-center gap-0.5" aria-hidden="true">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            s <= stars ? 'fill-[#F5A623] text-[#D9820B]' : 'text-[#E0D0BC]'
                          }`}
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
                    <Check
                      className="w-5 h-5 text-[#2B7A47] shrink-0 self-start"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* 4. Gry i nagrody (Warm Storybook Watercolor Tiles matching English Home) */}
      <section aria-labelledby="math-extra-heading" className="pt-1 space-y-4">
        <h2 id="math-extra-heading" className="font-display text-2xl font-bold text-[#3E2F2B]">
          Gry i nagrody
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {extras.map((x) => (
            <button
              key={x.id}
              type="button"
              disabled={x.disabled}
              onClick={() => {
                playToneEffect('tap', soundEffectsEnabled);
                x.onClick();
              }}
              className="storybook-card rounded-[26px] p-4 flex items-center gap-4 text-left hover:-translate-y-0.5 hover:border-[#DFC29D] active:scale-[0.99] transition-all min-h-[108px] disabled:opacity-55 disabled:hover:translate-y-0"
            >
              <div className="w-[72px] h-[72px] rounded-2xl watercolor-frame overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src={x.imgSrc}
                  alt={x.imgAlt}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover scale-[1.06]"
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-lg font-bold text-[#3E2F2B] leading-tight">
                  {x.title}
                </h3>
                <p className="mt-1 text-xs sm:text-sm font-semibold text-[#755F51] tabular-nums">
                  {x.desc}
                </p>
              </div>
            </button>
          ))}
        </div>

        {/* Featured Multiplication Reward: Domek Iskierki */}
        <button
          type="button"
          onClick={() => {
            playToneEffect('tap', soundEffectsEnabled);
            onOpenHouse();
          }}
          className="relative w-full rounded-[28px] border-2 border-[#E6C57B] bg-gradient-to-r from-[#FFFDF7] via-[#FFF6E3] to-[#F3FAF4] shadow-[0_6px_20px_rgba(180,125,40,0.10)] p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 text-left hover:-translate-y-0.5 hover:border-[#D9AE54] active:scale-[0.99] transition-all"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-24 h-[74px] sm:w-28 sm:h-[84px] rounded-2xl border-2 border-[#E8CCA2] overflow-hidden shrink-0 shadow-xs bg-[#F6E5CB]">
              <img
                src={
                  HOUSE_STAGE_ART_MAP[getActiveHouseStageId(progress)]?.src ??
                  STORYBOOK_ART.houseStage0
                }
                alt="Akwarelowy domek Iskierki w dziupli"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#3E2F2B] leading-tight">
                  Domek Iskierki
                </h3>
                {claimableHouseItems.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#55B373] text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-xs">
                    <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                    Nowa nagroda!
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-semibold text-[#755F51] tabular-nums">
                Urządzaj przytulną dziuplę krok po kroku · odblokowano{' '}
                <span className="font-extrabold text-[#2B7A47]">
                  {progress.houseOwned.length} z {HOUSE_CATALOG.length}
                </span>{' '}
                etapów
              </p>
            </div>
          </div>
          <span className="btn-puffy-amber min-h-[48px] px-5 rounded-full font-display text-sm sm:text-base font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
            Urządź domek
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </span>
        </button>

        {/* Shared Wardrobe Reward Banner — Math stars spend directly on Iskierka's outfits too */}
        <button
          type="button"
          onClick={() => {
            playToneEffect('tap', soundEffectsEnabled);
            onOpenWardrobe();
          }}
          className="w-full storybook-card rounded-[26px] p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 text-left hover:-translate-y-0.5 hover:border-[#DFC29D] active:scale-[0.99] transition-all bg-gradient-to-r from-[#FFFDF9] via-[#FFF9EE] to-[#FFFDF9]"
        >
          <div className="flex items-center gap-4 min-w-0">
            <MascotAvatar
              size="sm"
              equippedAccessories={equippedAccessories}
              className="w-[68px] h-[68px] shrink-0"
            />
            <div className="min-w-0">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#3E2F2B] leading-tight">
                Garderoba Iskierki
              </h3>
              <p className="mt-1 text-sm font-semibold text-[#755F51] tabular-nums">
                Wspólne gwiazdki działają też w garderobie · masz{' '}
                <span className="font-extrabold text-[#B86B0A]">
                  {formatStarsPl(availableStars)}
                </span>{' '}
                do wydania!
              </p>
            </div>
          </div>
          <span className="btn-puffy-white min-h-[46px] px-5 rounded-full font-display text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
            Przebierz Iskierkę
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </span>
        </button>
      </section>

      {/* 5. Parent Corner — Direct access to Parent Studio from Multiplication */}
      <section
        aria-labelledby="math-parent-corner-heading"
        className="rounded-[28px] bg-[#FFFBEF] border-2 border-dashed border-[#E2CA86] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="math-parent-corner-heading"
              className="font-display text-lg font-bold text-[#4E3818]"
            >
              Dla rodzica
            </h2>
            <p className="text-sm font-semibold text-[#6B5028]">
              Statystyki opanowanych działań, rekord Błyskawicy i ustawienia
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 max-w-full">
            <button
              type="button"
              onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                startParentHold();
              }}
              onPointerUp={() => stopParentHold(true)}
              onPointerLeave={() => stopParentHold(false)}
              onPointerCancel={() => stopParentHold(false)}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                  e.preventDefault();
                  startParentHold();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  stopParentHold(true);
                }
              }}
              aria-label="Panel rodzica — przytrzymaj przez ponad sekundę, aby otworzyć"
              className="relative overflow-hidden select-none min-h-[46px] max-w-full px-5 py-2.5 rounded-full bg-white border-2 border-dashed border-[#D3B56E] text-sm font-bold text-[#5C4118] hover:bg-[#FFFDF5] inline-flex items-center gap-2 text-left"
            >
              {holdProgress > 0 && (
                <span
                  className="absolute inset-y-0 left-0 bg-amber-200/70 transition-all"
                  style={{ width: `${holdProgress}%` }}
                />
              )}
              <Lock className="w-4 h-4 relative z-10 shrink-0" aria-hidden="true" />
              <span className="relative z-10">Panel rodzica · przytrzymaj</span>
            </button>
            {holdHintVisible && (
              <span className="text-xs font-bold text-[#8A5A12]">
                Przytrzymaj przycisk chwilę dłużej, aby wejść do Panelu rodzica.
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
