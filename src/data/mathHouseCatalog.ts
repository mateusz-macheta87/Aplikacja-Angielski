// Domek Iskierki — Cohesive full-scene cottage evolution catalog & pure unlock helpers.
// Every stage is a unified hand-painted 4:3 Beatrix Potter interior (zero pasted stickers).
import type { MultProgress } from '../engine/multiplication';
import { countMastered } from '../engine/multiplication';

export type HouseMilestone =
  | { kind: 'stops'; target: number; labelPl: string }
  | { kind: 'mastered'; target: number; labelPl: string }
  | { kind: 'test'; target: 1; labelPl: string };

export interface HouseStageUpgrade {
  id: string;
  stageNumber: number;
  namePl: string;
  subtitlePl: string;
  descriptionPl: string;
  /** Star price when purchasable from the shared star wallet; 0 for free milestone rewards. */
  priceStars: number;
  /** Present on exclusive Multiplication milestone rewards (free once earned). */
  milestone?: HouseMilestone;
  /** Optional prerequisite stage id that must be unlocked first. */
  requiresStageId?: string;
  /** Cheerful Polish reaction shown when viewing or unlocking this stage. */
  reactionPl: string;
  /** True for the candlelit starry twilight painting. */
  isEveningScene?: boolean;
}

export const HOUSE_STARTER_STAGE_ID = 'house-stage-0';

export const HOUSE_CATALOG: HouseStageUpgrade[] = [
  {
    id: 'house-stage-1',
    stageNumber: 1,
    namePl: 'Kącik odpoczynku i liczenia',
    subtitlePl: 'Łóżeczko w gwiazdki · dywanik · liczydło',
    descriptionPl:
      'Przytulne łóżeczko z baldachimem pod oknem, pleciony dywanik i kolorowe liczydło do ćwiczeń.',
    priceStars: 3,
    reactionPl: 'Ale przytulnie! Łóżeczko w gwiazdki i liczydło idealnie pasują do mojej dziupli.',
  },
  {
    id: 'house-stage-2',
    stageNumber: 2,
    namePl: 'Biblioteczka i Sówka Mądrala',
    subtitlePl: 'Leśna biblioteczka · globus · Sówka Mądrala',
    descriptionPl:
      'Rzeźbiona półka z bajkami i paprotką oraz Sówka Mądrala w niebieskim szaliczku na pieńku.',
    priceStars: 0,
    milestone: {
      kind: 'stops',
      target: 2,
      labelPl: 'Ukończ 2 przystanki tabliczki',
    },
    reactionPl: 'Hu-hu! Sówka Mądrala pilnuje wszystkich zagadek z tabliczki mnożenia!',
  },
  {
    id: 'house-stage-3',
    stageNumber: 3,
    namePl: 'Jeżyk i Skrzynia Skarbów',
    subtitlePl: 'Jeżyk z jabłkami i ciastkami · Skrzynia Skarbów',
    descriptionPl:
      'Uśmiechnięty Jeżyk wpadł w odwiedziny z koszykiem pyszności, a obok łóżka lśni skrzynia skarbów!',
    priceStars: 4,
    reactionPl: 'Chrup-chrup! Jeżyk przyniósł jabłka i ciastka prosto z naszych historyjek.',
  },
  {
    id: 'house-stage-4',
    stageNumber: 4,
    namePl: 'Domek Mistrzyni ze świetlikami',
    subtitlePl: 'Lampka ze świetlikami · girlanda · Złoty Puchar',
    descriptionPl:
      'Na haczyku wisi lampka ze świetlikami, łuk zdobi girlanda ze stokrotek, a na półce lśni Złoty Puchar!',
    priceStars: 0,
    milestone: {
      kind: 'stops',
      target: 5,
      labelPl: 'Ukończ 5 przystanków tabliczki',
    },
    reactionPl: 'Wspaniale! Cały domek wygląda jak z najpiękniejszej bajki — prawdziwy Domek Mistrzyni!',
  },
  {
    id: 'house-stage-5',
    stageNumber: 5,
    namePl: 'Magiczny Wieczór pod gwiazdami',
    subtitlePl: 'Księżyc za oknem · złoty blask świetlików',
    descriptionPl:
      'Za okrągłym oknem świeci księżyc i gwiazdy, a lampka ze świetlikami otula cały domek ciepłym światłem.',
    priceStars: 5,
    requiresStageId: 'house-stage-4',
    reactionPl: 'Dobranoc, leśni przyjaciele! Przy blasku świetlików śni się najpiękniej.',
    isEveningScene: true,
  },
];

export const HOUSE_ITEM_IDS = new Set(HOUSE_CATALOG.map((item) => item.id));

export function getHouseItemById(id: string): HouseStageUpgrade | undefined {
  return HOUSE_CATALOG.find((item) => item.id === id);
}

export function countCompletedMultStops(progress: MultProgress): number {
  return Object.values(progress.stopStars).filter((stars) => stars > 0).length;
}

export interface HouseMilestoneProgress {
  current: number;
  target: number;
  met: boolean;
  labelPl: string;
}

export function getHouseMilestoneProgress(
  item: HouseStageUpgrade,
  progress: MultProgress
): HouseMilestoneProgress | null {
  if (!item.milestone) return null;
  const { kind, target, labelPl } = item.milestone;
  let current = 0;
  if (kind === 'stops') {
    current = countCompletedMultStops(progress);
  } else if (kind === 'mastered') {
    current = countMastered(progress);
  } else if (kind === 'test') {
    current = (progress.stopStars['test'] || 0) > 0 ? 1 : 0;
  }
  return {
    current: Math.min(current, target),
    target,
    met: current >= target,
    labelPl,
  };
}

export function isHouseMilestoneMet(item: HouseStageUpgrade, progress: MultProgress): boolean {
  const status = getHouseMilestoneProgress(item, progress);
  return status ? status.met : true;
}

/** Milestone rewards already earned in Math and ready to claim for free. */
export function getClaimableHouseItems(progress: MultProgress): HouseStageUpgrade[] {
  const owned = new Set(progress.houseOwned);
  return HOUSE_CATALOG.filter(
    (item) => Boolean(item.milestone) && !owned.has(item.id) && isHouseMilestoneMet(item, progress)
  );
}

export function canUnlockHouseItem(
  item: HouseStageUpgrade,
  progress: MultProgress,
  availableStars: number
): boolean {
  if (progress.houseOwned.includes(item.id)) return false;
  if (item.requiresStageId && !progress.houseOwned.includes(item.requiresStageId)) return false;
  if (item.milestone) return isHouseMilestoneMet(item, progress);
  return availableStars >= item.priceStars;
}

/** Highest owned daytime cottage stage, or the starter cottage if none are owned. */
export function getHighestOwnedDayStageId(progress: MultProgress): string {
  const owned = new Set(progress.houseOwned);
  for (let i = HOUSE_CATALOG.length - 1; i >= 0; i -= 1) {
    const stage = HOUSE_CATALOG[i];
    if (!stage.isEveningScene && owned.has(stage.id)) return stage.id;
  }
  return HOUSE_STARTER_STAGE_ID;
}

/**
 * Resolves the single cohesive cottage painting currently displayed for the child:
 * - Uses the explicitly selected owned stage (stored in housePlaced[0]) when valid,
 * - Otherwise picks the highest unlocked stage,
 * - Falls back to the sunny empty starter cottage (house-stage-0).
 */
export function getActiveHouseStageId(progress: MultProgress): string {
  const owned = new Set(progress.houseOwned);
  const selected = progress.housePlaced[0];
  if (selected && owned.has(selected)) return selected;

  for (let i = HOUSE_CATALOG.length - 1; i >= 0; i -= 1) {
    if (owned.has(HOUSE_CATALOG[i].id)) return HOUSE_CATALOG[i].id;
  }
  return HOUSE_STARTER_STAGE_ID;
}
