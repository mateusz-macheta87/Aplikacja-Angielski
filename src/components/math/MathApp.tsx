import React, { useCallback, useEffect, useState } from 'react';
import {
  HouseTimeOfDay,
  MULT_STOPS,
  MultFact,
  MultProgress,
  MultStop,
  applyAnswer,
  getLightningPool,
  getStopFacts,
  getTrickyFacts,
} from '../../engine/multiplication';
import { formatLocalDateKey } from '../../engine/gameEngine';
import { preloadMathVoice, stopSpeaking } from '../../engine/audioEngine';
import type { AppBranch } from '../../types/curriculum';
import { MathHomeView } from './MathHomeView';
import { MathPracticeView, PracticeMode } from './MathPracticeView';
import { MathLightningView } from './MathLightningView';
import { MathGridView } from './MathGridView';
import { MathHouseView } from './MathHouseView';

type MathScreen =
  | { type: 'home' }
  | {
      type: 'practice';
      mode: PracticeMode;
      title: string;
      stopId?: string;
      source: 'stop' | 'riddles' | 'tricky';
      pool: MultFact[];
      count: number;
    }
  | { type: 'lightning' }
  | { type: 'grid' }
  | { type: 'house' };

interface MathAppProps {
  progress: MultProgress;
  availableStars: number;
  onUpdate: (updater: (prev: MultProgress) => MultProgress) => void;
  soundEffectsEnabled: boolean;
  onToggleSound: () => void;
  equippedAccessories: string[];
  onBuyOrClaimHouseItem: (itemId: string) => void;
  onTogglePlaceHouseItem: (itemId: string) => void;
  onChangeHouseTimeOfDay: (mode: HouseTimeOfDay) => void;
  onChangeBranch: (b: AppBranch) => void;
  onOpenWardrobe: () => void;
  onOpenParent: () => void;
}

export const MathApp: React.FC<MathAppProps> = ({
  progress,
  availableStars,
  onUpdate,
  soundEffectsEnabled,
  onToggleSound,
  equippedAccessories,
  onBuyOrClaimHouseItem,
  onTogglePlaceHouseItem,
  onChangeHouseTimeOfDay,
  onChangeBranch,
  onOpenWardrobe,
  onOpenParent,
}) => {
  const [screen, setScreen] = useState<MathScreen>({ type: 'home' });

  useEffect(() => {
    preloadMathVoice();
  }, []);
  // bump to remount a game for "Jeszcze raz"
  const [round, setRound] = useState(0);

  const go = (next: MathScreen) => {
    stopSpeaking();
    setRound((r) => r + 1);
    setScreen(next);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const goHome = () => go({ type: 'home' });

  const recordAnswer = useCallback(
    (key: string, correct: boolean, helped = false) => {
      onUpdate((prev) => ({
        ...prev,
        facts: { ...prev.facts, [key]: applyAnswer(prev.facts[key], correct, helped) },
      }));
    },
    [onUpdate]
  );

  const recordSession = useCallback(
    (stars: number, stopId?: string, lightningScore?: number) => {
      const today = formatLocalDateKey(new Date());
      onUpdate((prev) => ({
        ...prev,
        stars: prev.stars + stars,
        sessions: prev.sessions + 1,
        stopStars: stopId
          ? { ...prev.stopStars, [stopId]: Math.max(prev.stopStars[stopId] || 0, stars) }
          : prev.stopStars,
        bestLightning: Math.max(prev.bestLightning, lightningScore ?? 0),
        completedDates: prev.completedDates.includes(today)
          ? prev.completedDates
          : [...prev.completedDates, today].slice(-400),
      }));
    },
    [onUpdate]
  );

  const openStop = (stop: MultStop) =>
    go({
      type: 'practice',
      mode: stop.kind === 'test' ? 'test' : 'practice',
      title: stop.kind === 'table' ? `Tabliczka ${stop.title.toLowerCase()}` : stop.title,
      stopId: stop.id,
      source: 'stop',
      pool: getStopFacts(stop),
      count: stop.kind === 'test' ? 20 : stop.kind === 'mixed' ? 12 : 10,
    });

  const openRiddles = () =>
    go({
      type: 'practice',
      mode: 'riddle',
      title: 'Zagadki',
      source: 'riddles',
      pool: getLightningPool(progress),
      count: 10,
    });

  const openTricky = () => {
    const tricky = getTrickyFacts(progress);
    if (tricky.length === 0) {
      goHome();
      return;
    }
    go({
      type: 'practice',
      mode: 'practice',
      title: 'Trudne działania',
      source: 'tricky',
      pool: tricky,
      count: Math.min(10, tricky.length),
    });
  };

  if (screen.type === 'practice') {
    const canPlayAgain =
      screen.source !== 'tricky' || getTrickyFacts(progress).length > 0;
    const handlePlayAgain = () => {
      if (screen.source === 'stop' && screen.stopId) {
        const stop = MULT_STOPS.find((s) => s.id === screen.stopId);
        if (stop) {
          openStop(stop);
          return;
        }
      }
      if (screen.source === 'riddles') {
        openRiddles();
        return;
      }
      if (screen.source === 'tricky') {
        openTricky();
        return;
      }
      go({ ...screen });
    };
    return (
      <MathPracticeView
        key={round}
        title={screen.title}
        mode={screen.mode}
        pool={screen.pool}
        count={screen.count}
        progress={progress}
        soundEffectsEnabled={soundEffectsEnabled}
        equippedAccessories={equippedAccessories}
        canPlayAgain={canPlayAgain}
        onAnswer={recordAnswer}
        onFinish={(stars) => recordSession(stars, screen.stopId)}
        onPlayAgain={handlePlayAgain}
        onBack={goHome}
      />
    );
  }

  if (screen.type === 'lightning') {
    return (
      <MathLightningView
        key={round}
        pool={getLightningPool(progress)}
        progress={progress}
        soundEffectsEnabled={soundEffectsEnabled}
        equippedAccessories={equippedAccessories}
        onAnswer={(key, ok) => recordAnswer(key, ok)}
        onFinish={(score, stars) => recordSession(stars, undefined, score)}
        onBack={goHome}
      />
    );
  }

  if (screen.type === 'grid') {
    return <MathGridView progress={progress} soundEffectsEnabled={soundEffectsEnabled} onBack={goHome} />;
  }

  if (screen.type === 'house') {
    return (
      <MathHouseView
        progress={progress}
        availableStars={availableStars}
        equippedAccessories={equippedAccessories}
        soundEffectsEnabled={soundEffectsEnabled}
        onBuyOrClaimItem={onBuyOrClaimHouseItem}
        onTogglePlaceItem={onTogglePlaceHouseItem}
        onChangeTimeOfDay={onChangeHouseTimeOfDay}
        onOpenWardrobe={onOpenWardrobe}
        onBack={goHome}
      />
    );
  }

  return (
    <MathHomeView
      progress={progress}
      availableStars={availableStars}
      soundEffectsEnabled={soundEffectsEnabled}
      equippedAccessories={equippedAccessories}
      onToggleSound={onToggleSound}
      onChangeBranch={onChangeBranch}
      onOpenStop={openStop}
      onOpenLightning={() => go({ type: 'lightning' })}
      onOpenRiddles={openRiddles}
      onOpenTricky={openTricky}
      onOpenGrid={() => go({ type: 'grid' })}
      onOpenHouse={() => go({ type: 'house' })}
      onOpenWardrobe={onOpenWardrobe}
      onOpenParent={onOpenParent}
    />
  );
};
