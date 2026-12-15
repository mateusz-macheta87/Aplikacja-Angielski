import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Eye,
  Gift,
  Home,
  Moon,
  RotateCcw,
  Shirt,
  Sparkles,
  Star,
  Sun,
  X,
} from 'lucide-react';
import {
  HOUSE_CATALOG,
  HOUSE_STARTER_STAGE_ID,
  HouseStageUpgrade,
  getActiveHouseStageId,
  getClaimableHouseItems,
  getHighestOwnedDayStageId,
  getHouseItemById,
  getHouseMilestoneProgress,
} from '../../data/mathHouseCatalog';
import { HOUSE_STAGE_ART_MAP, STORYBOOK_ART } from '../../data/storybookArt';
import { formatStarsPl } from '../../engine/gameEngine';
import { playToneEffect, speakMathClips } from '../../engine/audioEngine';
import type { HouseTimeOfDay, MultProgress } from '../../engine/multiplication';
import { renderHousePostcard } from '../../utils/housePostcardExporter';
import { triggerPngDownload } from '../../utils/postcardExporter';
import { MathShell } from './MathShell';

interface MathHouseViewProps {
  progress: MultProgress;
  availableStars: number;
  soundEffectsEnabled: boolean;
  onBuyOrClaimItem: (itemId: string) => void;
  onTogglePlaceItem: (itemId: string) => void;
  onChangeTimeOfDay: (mode: HouseTimeOfDay) => void;
  onOpenWardrobe: () => void;
  onBack: () => void;
}

export const MathHouseView: React.FC<MathHouseViewProps> = ({
  progress,
  availableStars,
  soundEffectsEnabled,
  onBuyOrClaimItem,
  onTogglePlaceItem,
  onChangeTimeOfDay,
  onOpenWardrobe,
  onBack,
}) => {
  const [previewStageId, setPreviewStageId] = useState<string | null>(null);
  const [customReaction, setCustomReaction] = useState<string | null>(null);
  const [postcardUrl, setPostcardUrl] = useState<string | null>(null);
  const [postcardLoading, setPostcardLoading] = useState(false);

  useEffect(() => {
    if (!postcardUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPostcardUrl(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [postcardUrl]);

  const ownedSet = useMemo(() => new Set(progress.houseOwned), [progress.houseOwned]);
  const claimableItems = useMemo(() => getClaimableHouseItems(progress), [progress]);

  // Active owned cottage painting (evolves automatically as the child unlocks new stages)
  const ownedStageId = getActiveHouseStageId(progress);
  const displayedStageId = previewStageId ?? ownedStageId;
  const isPreviewing = previewStageId !== null;
  const isLockedPreview =
    isPreviewing && displayedStageId !== HOUSE_STARTER_STAGE_ID && !ownedSet.has(displayedStageId);
  const displayedMeta = getHouseItemById(displayedStageId);
  const displayedArt = HOUSE_STAGE_ART_MAP[displayedStageId] || {
    src: STORYBOOK_ART.houseStage0,
    altPl: 'Słoneczny domek Iskierki w dziupli',
  };

  const ownsEvening = ownedSet.has('house-stage-5');
  const isEveningDisplayed = displayedStageId === 'house-stage-5';

  const activeReaction =
    customReaction ||
    (isPreviewing && displayedMeta
      ? `Podgląd etapu ${displayedMeta.stageNumber}: ${displayedMeta.reactionPl}`
      : displayedMeta
        ? displayedMeta.reactionPl
        : 'Iskierka właśnie się wprowadziła! Zbieraj gwiazdki i kończ przystanki, aby urządzać jej leśny domek.');

  const handlePreview = (stage: HouseStageUpgrade) => {
    playToneEffect('tap', soundEffectsEnabled);
    setCustomReaction(null);
    setPreviewStageId((prev) => (prev === stage.id ? null : stage.id));
  };

  const handleUnlock = (stage: HouseStageUpgrade) => {
    playToneEffect('fanfare', soundEffectsEnabled);
    setPreviewStageId(null);
    setCustomReaction(stage.reactionPl);
    onBuyOrClaimItem(stage.id);
    if (soundEffectsEnabled) {
      speakMathClips(['celebrate:ok'], 'Brawo!');
    }
  };

  const handleSelectOwnedStage = (stage: HouseStageUpgrade) => {
    playToneEffect('tap', soundEffectsEnabled);
    setPreviewStageId(null);
    setCustomReaction(stage.reactionPl);
    onChangeTimeOfDay(stage.isEveningScene ? 'evening' : 'day');
    if (ownedStageId !== stage.id) {
      onTogglePlaceItem(stage.id);
    }
  };

  const handleSwitchDayEvening = (mode: 'day' | 'evening') => {
    playToneEffect('tap', soundEffectsEnabled);
    setCustomReaction(null);
    if (mode === 'evening') {
      if (ownsEvening) {
        setPreviewStageId(null);
        if (ownedStageId !== 'house-stage-5') onTogglePlaceItem('house-stage-5');
        onChangeTimeOfDay('evening');
      } else {
        setPreviewStageId('house-stage-5');
      }
      return;
    }

    // Switching to Day
    onChangeTimeOfDay('day');
    if (previewStageId === 'house-stage-5') {
      setPreviewStageId(null);
      return;
    }
    if (ownedStageId === 'house-stage-5') {
      const bestDay = getHighestOwnedDayStageId(progress);
      if (bestDay !== HOUSE_STARTER_STAGE_ID) {
        setPreviewStageId(null);
        onTogglePlaceItem(bestDay);
      } else {
        setPreviewStageId(HOUSE_STARTER_STAGE_ID);
      }
    }
  };

  const handleTapPainting = () => {
    playToneEffect('success', soundEffectsEnabled);
    if (soundEffectsEnabled) {
      speakMathClips([progress.houseOwned.length >= 3 ? 'celebrate:3' : 'celebrate:ok'], 'Brawo!');
    }
    setCustomReaction(
      displayedMeta
        ? displayedMeta.reactionPl
        : 'Cześć! Pomóż mi urządzić domek — kliknij „Podejrzyj” obok, żeby zobaczyć jak się zmieni!'
    );
  };

  const handleTakePostcard = async () => {
    if (isLockedPreview) return;
    setPostcardLoading(true);
    playToneEffect('success', soundEffectsEnabled);
    try {
      const dataUrl = await renderHousePostcard({
        stageId: displayedStageId,
        ownedCount: progress.houseOwned.length,
      });
      if (dataUrl) setPostcardUrl(dataUrl);
    } finally {
      setPostcardLoading(false);
    }
  };

  return (
    <MathShell
      title="Domek Iskierki"
      onBack={onBack}
      rightSlot={
        <span className="px-4 py-1.5 rounded-full bg-[#FEF5D9] border-2 border-[#F3DFA2] font-display text-sm font-bold text-[#784A14] inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap shrink-0">
          <Star className="w-4 h-4 fill-[#F5A623] text-[#D9820B]" aria-hidden="true" />
          {formatStarsPl(availableStars)}
        </span>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Full-bleed Unified Watercolor Cottage Painting (Zero Stickers!) */}
        <section className="lg:col-span-7 lg:sticky lg:top-6 storybook-card rounded-[32px] p-4 sm:p-5 flex flex-col items-center text-center">
          <div
            data-testid="house-stage"
            data-stage-id={displayedStageId}
            className="relative w-full aspect-[4/3] rounded-[24px] border-2 border-[#E6CDA9] bg-[#F6E5CB] overflow-hidden shadow-inner select-none"
          >
            {/* Single cohesive full-scene picture-book illustration */}
            <button
              type="button"
              onClick={handleTapPainting}
              aria-label={`Domek Iskierki: ${displayedArt.altPl}. Kliknij, aby posłuchać Iskierki.`}
              className="absolute inset-0 w-full h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-500"
            >
              <img
                key={displayedStageId}
                src={displayedArt.src}
                alt={displayedArt.altPl}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover block transition-opacity duration-300"
              />
            </button>

            {/* Bottom-left Return button when previewing an upgrade (never overlaps Day/Evening pill) */}
            {isPreviewing && (
              <button
                type="button"
                onClick={() => {
                  playToneEffect('tap', soundEffectsEnabled);
                  setPreviewStageId(null);
                  setCustomReaction(null);
                }}
                className="absolute bottom-3 left-3 z-20 min-h-[38px]! sm:min-h-[42px]! px-3.5 rounded-full bg-[#FFFDF8]/95 border border-[#BBD6F7] shadow-sm text-xs font-bold text-[#235DA3] hover:bg-white inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Wróć do mojego domku
              </button>
            )}

            {/* Top-right Day / Magic Evening painting switcher */}
            <div
              role="group"
              aria-label="Pora dnia w domku"
              className="absolute top-3 right-3 z-20 inline-flex items-center rounded-full bg-[#FFFDF8]/92 border border-[#E5D3BC] p-1 shadow-sm backdrop-blur-xs"
            >
              <button
                type="button"
                aria-pressed={!isEveningDisplayed}
                onClick={() => handleSwitchDayEvening('day')}
                className={`min-h-[34px]! sm:min-h-[36px]! px-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                  !isEveningDisplayed
                    ? 'bg-[#F5A623] text-white shadow-xs'
                    : 'text-[#6E5B4F] hover:text-[#3E2F2B]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                Dzień
              </button>
              <button
                type="button"
                aria-pressed={isEveningDisplayed}
                onClick={() => handleSwitchDayEvening('evening')}
                className={`min-h-[34px]! sm:min-h-[36px]! px-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                  isEveningDisplayed
                    ? 'bg-[#3D3566] text-[#FFF6DC] shadow-xs'
                    : 'text-[#6E5B4F] hover:text-[#3E2F2B]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                Wieczór
              </button>
            </div>
          </div>

          {/* Stage Title & Cozy Reaction */}
          <div className="mt-4 w-full rounded-[20px] bg-[#FFF8EE] border border-[#EFE0CC] px-4 py-3 text-left sm:text-center">
            <p className="font-display text-base font-bold text-[#3E2F2B]">
              {isPreviewing && displayedMeta
                ? `Podgląd · ${displayedMeta.namePl}`
                : displayedMeta
                  ? `Etap ${displayedMeta.stageNumber} · ${displayedMeta.namePl}`
                  : 'Słoneczna dziupla na start'}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[#6E5B4F] leading-snug">
              {activeReaction}
            </p>
          </div>

          {/* Stage Actions */}
          <div className="mt-4 w-full flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={postcardLoading || isLockedPreview}
              onClick={handleTakePostcard}
              className="btn-puffy-amber min-h-[46px] px-5 rounded-full font-display text-sm font-bold inline-flex items-center gap-2 disabled:opacity-55 disabled:cursor-not-allowed"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              {isLockedPreview
                ? 'Najpierw odblokuj etap'
                : postcardLoading
                  ? 'Robię zdjęcie...'
                  : 'Zrób zdjęcie domku'}
            </button>
            <button
              type="button"
              onClick={() => {
                playToneEffect('tap', soundEffectsEnabled);
                onOpenWardrobe();
              }}
              className="btn-puffy-white min-h-[46px] px-4 rounded-full font-display text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Shirt className="w-4 h-4 text-[#2F6DB5]" aria-hidden="true" />
              Przebierz Iskierkę
            </button>
          </div>
        </section>

        {/* Right: 5 Cohesive Cottage Evolution Chapters */}
        <section className="lg:col-span-5 storybook-card rounded-[32px] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <h2 className="font-display text-xl font-bold text-[#3E2F2B] flex items-center gap-2">
              <Home className="w-5 h-5 text-[#D9820B]" aria-hidden="true" />
              Urządzanie domku
            </h2>
            <span className="text-xs font-bold text-[#755F51] tabular-nums">
              Etapy: {progress.houseOwned.length} / {HOUSE_CATALOG.length}
            </span>
          </div>

          {claimableItems.length > 0 && (
            <div className="mb-4 rounded-[22px] bg-[#EEF9F1] border-2 border-[#9AD4AE] px-3.5 py-3 flex items-center gap-3 text-left">
              <span className="w-9 h-9 rounded-full bg-[#55B373] text-white flex items-center justify-center shrink-0">
                <Gift className="w-4 h-4" aria-hidden="true" />
              </span>
              <p className="text-sm font-bold text-[#1E5C32] leading-snug">
                Brawo! Czeka darmowe ulepszenie domku za Twoje postępy w mnożeniu!
              </p>
            </div>
          )}

          <div className="space-y-3">
            {HOUSE_CATALOG.map((stage) => {
              const art = HOUSE_STAGE_ART_MAP[stage.id];
              const owned = ownedSet.has(stage.id);
              const isShowing = !isPreviewing && ownedStageId === stage.id;
              const isPreviewingThis = previewStageId === stage.id;
              const milestone = getHouseMilestoneProgress(stage, progress);
              const isFreeMilestoneReady = !owned && Boolean(milestone?.met);
              const prereqStage = stage.requiresStageId
                ? getHouseItemById(stage.requiresStageId)
                : undefined;
              const missingPrereq = Boolean(
                stage.requiresStageId && !ownedSet.has(stage.requiresStageId)
              );
              const canAfford =
                !owned &&
                !milestone &&
                !missingPrereq &&
                availableStars >= stage.priceStars;

              return (
                <article
                  key={stage.id}
                  className={`rounded-[22px] border-2 p-3 transition-all ${
                    isShowing
                      ? 'bg-[#EEF9F1] border-[#55B373] shadow-sm'
                      : isFreeMilestoneReady
                        ? 'bg-[#FFFDF2] border-[#F4A938] ring-3 ring-[#FDE68A]/55 shadow-sm'
                        : isPreviewingThis
                          ? 'bg-[#F0F7FF] border-[#5496E8] ring-3 ring-[#BFDBFE]/55 shadow-sm'
                          : 'bg-[#FFFDF8] border-[#EFE0CC] hover:border-[#DFC3A0]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Crisp 4:3 mini painting thumbnail */}
                    <button
                      type="button"
                      onClick={() =>
                        owned ? handleSelectOwnedStage(stage) : handlePreview(stage)
                      }
                      aria-label={
                        owned
                          ? `Pokaż w domku: ${stage.namePl}`
                          : `Podejrzyj etap: ${stage.namePl}`
                      }
                      className="relative w-24 h-[72px] rounded-xl border border-[#E5CFAF] overflow-hidden shrink-0 bg-[#F6E5CB] cursor-pointer"
                    >
                      {art ? (
                        <img
                          src={art.src}
                          alt={art.altPl}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : null}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#9A8577]">
                          Etap {stage.stageNumber}
                        </span>
                        <span
                          className={`text-xs font-extrabold inline-flex items-center gap-1 tabular-nums ${
                            owned
                              ? 'text-[#226B3B]'
                              : isFreeMilestoneReady
                                ? 'text-[#226B3B]'
                                : milestone
                                  ? 'text-[#235DA3]'
                                  : 'text-[#A86209]'
                          }`}
                        >
                          {owned ? (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              Masz
                            </>
                          ) : isFreeMilestoneReady ? (
                            <>
                              <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                              Za darmo!
                            </>
                          ) : milestone ? (
                            <>
                              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                              Nagroda
                            </>
                          ) : (
                            <>
                              <Star
                                className="w-3.5 h-3.5 fill-[#F5A623] text-[#D9820B]"
                                aria-hidden="true"
                              />
                              {stage.priceStars}
                            </>
                          )}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-bold text-[#3E2F2B] leading-tight mt-0.5">
                        {stage.namePl}
                      </h3>
                      <p className="text-xs font-semibold text-[#755F51] mt-0.5 leading-snug">
                        {stage.subtitlePl}
                      </p>
                    </div>
                  </div>

                  {!owned && milestone && (
                    <div className="mt-2.5 rounded-xl bg-[#F7F1E7] px-2.5 py-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#5C463A]">
                        <span>{milestone.labelPl}</span>
                        <span className="tabular-nums text-[#235DA3]">
                          {milestone.current}/{milestone.target}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-[#E5D7C3] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            milestone.met ? 'bg-[#55B373]' : 'bg-[#5496E8]'
                          }`}
                          style={{
                            width: `${Math.min(100, (milestone.current / milestone.target) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="mt-3">
                    {owned ? (
                      <button
                        type="button"
                        onClick={() => handleSelectOwnedStage(stage)}
                        className={`min-h-[42px] w-full rounded-full font-display text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 ${
                          isShowing ? 'btn-puffy-white' : 'btn-puffy-green'
                        }`}
                      >
                        {isShowing ? (
                          <>
                            <Check className="w-4 h-4 text-[#226B3B]" aria-hidden="true" />
                            Aktualnie w domku
                          </>
                        ) : (
                          'Pokaż ten etap w domku'
                        )}
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handlePreview(stage)}
                          aria-pressed={isPreviewingThis}
                          aria-label={`${isPreviewingThis ? 'Ukryj podgląd' : 'Podejrzyj'}: ${stage.namePl}`}
                          className={`min-h-[42px] px-3 rounded-full font-display text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                            isPreviewingThis ? 'btn-puffy-blue' : 'btn-puffy-white'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {isPreviewingThis ? 'Ukryj' : 'Podejrzyj'}
                        </button>

                        {milestone ? (
                          isFreeMilestoneReady ? (
                            <button
                              type="button"
                              onClick={() => handleUnlock(stage)}
                              className="btn-puffy-green min-h-[42px] px-3 rounded-full font-display text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap"
                            >
                              <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              Odbierz!
                            </button>
                          ) : (
                            <span className="min-h-[42px] px-2 rounded-full bg-[#F0E6D8] text-[#7D6C5F] font-display text-[11px] font-bold flex items-center justify-center text-center leading-tight">
                              Zdobądź w grze
                            </span>
                          )
                        ) : missingPrereq ? (
                          <button
                            type="button"
                            disabled
                            className="min-h-[42px] px-2 rounded-full bg-[#F0E6D8] text-[#7D6C5F] font-display text-[11px] font-bold cursor-not-allowed leading-tight"
                          >
                            {`Najpierw Etap ${prereqStage?.stageNumber ?? 4}`}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => handleUnlock(stage)}
                            className={`min-h-[42px] px-3 rounded-full font-display text-xs font-bold whitespace-nowrap tabular-nums ${
                              canAfford
                                ? 'btn-puffy-amber'
                                : 'bg-[#F0E6D8] text-[#9A897A] cursor-not-allowed'
                            }`}
                          >
                            {canAfford
                              ? `Kup · ${stage.priceStars} ⭐`
                              : `Brak ${stage.priceStars - availableStars} ⭐`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {progress.houseOwned.length > 0 && displayedStageId !== HOUSE_STARTER_STAGE_ID && (
            <button
              type="button"
              onClick={() => {
                playToneEffect('tap', soundEffectsEnabled);
                setCustomReaction('Tak wyglądał domek Iskierki na samym początku przygody!');
                setPreviewStageId(HOUSE_STARTER_STAGE_ID);
              }}
              className="mt-3 w-full py-2 text-xs font-bold text-[#755F51] hover:text-[#3E2F2B] underline underline-offset-4"
            >
              Zobacz, jak domek wyglądał na start
            </button>
          )}
        </section>
      </div>

      {/* House Postcard Preview Modal */}
      {postcardUrl && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setPostcardUrl(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2F2B]/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="house-postcard-title"
        >
          <div className="relative w-full max-w-xl rounded-[32px] bg-[#FFFDF8] border-2 border-[#F0DFC8] p-6 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => setPostcardUrl(null)}
              aria-label="Zamknij podgląd zdjęcia domku"
              className="absolute top-4 right-4 w-11 h-11 min-h-0! rounded-full bg-[#FAF3E8] border border-[#E7D8C5] flex items-center justify-center text-[#6E5B4F] hover:text-[#3E2F2B]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <h3
              id="house-postcard-title"
              className="font-display text-2xl font-bold text-[#3E2F2B]"
            >
              Zdjęcie Domku Iskierki gotowe!
            </h3>
            <p className="mt-1 text-sm font-semibold text-[#755F51]">
              Możesz zapisać tę bajkową pocztówkę na pamiątkę.
            </p>

            <div className="mt-4 rounded-[22px] overflow-hidden border-2 border-[#EED9BD] shadow-md bg-[#FFF8EC]">
              <img
                src={postcardUrl}
                alt="Pocztówka przedstawiająca Domek Iskierki"
                className="w-full h-auto block"
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => triggerPngDownload(postcardUrl, 'domek-iskierki.png')}
                className="btn-puffy-green min-h-[48px] px-7 rounded-full font-display text-sm font-bold inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Zapisz pocztówkę (PNG)
              </button>
              <button
                type="button"
                onClick={() => setPostcardUrl(null)}
                className="btn-puffy-white min-h-[48px] px-6 rounded-full font-display text-sm font-bold"
              >
                Zamknij
              </button>
            </div>
          </div>
        </div>
      )}
    </MathShell>
  );
};
