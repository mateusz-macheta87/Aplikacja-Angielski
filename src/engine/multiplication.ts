// Multiplication branch engine: facts a × b with factors 1–10 and product ≤ 65.
// Pure functions only (randomness is injected) so everything here is testable.
import { STORY_IDS, StoryId, canTellStory, storyClipKeys, storySentences } from '../data/mathStories';
import { HOUSE_ITEM_IDS } from '../data/mathHouseCatalog';

export const MAX_PRODUCT = 65;
export const MAX_FACTOR = 10;
export const MAX_BOX = 5;
export const MASTERED_BOX = 3;

export interface MultFact {
  a: number;
  b: number;
  product: number;
  key: string;
}

export interface MultFactStat {
  /** Leitner box 0–5. 3+ counts as "umie". */
  box: number;
  correct: number;
  wrong: number;
}

export type HouseTimeOfDay = 'day' | 'evening';

export interface MultProgress {
  facts: Record<string, MultFactStat>;
  stopStars: Record<string, number>;
  stars: number;
  starsSpent: number;
  completedDates: string[];
  bestLightning: number;
  sessions: number;
  houseOwned: string[];
  housePlaced: string[];
  houseTimeOfDay: HouseTimeOfDay;
}

export type MultStopKind = 'table' | 'mixed' | 'test';

export interface MultStop {
  id: string;
  kind: MultStopKind;
  table?: number;
  num: number;
  title: string;
  description: string;
}

/**
 * - product:   a × b = ?            (keypad)
 * - missing:   a × ? = product      (factor tiles)
 * - dots:      count a rows of b beads (number tiles)
 * - truefalse: a × b = shown — true or false? (answer 1 / 0)
 * - sequence:  counting by b with one gap, the gap is a × b (keypad)
 * - addition:  b + b + … (a times) — pick the matching multiplication
 *              (choices are encoded facts, see encodeFactChoice)
 * - story:     a containers with b items each (keypad)
 */
export type MultQuestionType =
  | 'product'
  | 'missing'
  | 'dots'
  | 'truefalse'
  | 'sequence'
  | 'addition'
  | 'story';

export interface MultQuestion {
  fact: MultFact;
  type: MultQuestionType;
  answer: number;
  choices?: number[];
  /** truefalse: the result shown on screen */
  shown?: number;
  /** sequence: the visible terms; the term at gapIndex is hidden */
  terms?: number[];
  gapIndex?: number;
  /** story: which word-problem template */
  story?: StoryId;
}

export type Rng = () => number;

export function factKey(a: number, b: number): string {
  return `${a}x${b}`;
}

export function parseFactKey(key: string): MultFact | null {
  const m = /^(\d{1,2})x(\d{1,2})$/.exec(key);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (!isValidFact(a, b)) return null;
  return { a, b, product: a * b, key };
}

export function isValidFact(a: number, b: number): boolean {
  return (
    Number.isInteger(a) &&
    Number.isInteger(b) &&
    a >= 1 &&
    b >= 1 &&
    a <= MAX_FACTOR &&
    b <= MAX_FACTOR &&
    a * b <= MAX_PRODUCT
  );
}

/** Every ordered fact in range (3×4 and 4×3 are separate cards). */
export const ALL_FACTS: MultFact[] = (() => {
  const list: MultFact[] = [];
  for (let a = 1; a <= MAX_FACTOR; a += 1) {
    for (let b = 1; b <= MAX_FACTOR; b += 1) {
      if (isValidFact(a, b)) list.push({ a, b, product: a * b, key: factKey(a, b) });
    }
  }
  return list;
})();

/** Facts of the "× n" table: n × b and b × n, both orders. */
export function getTableFacts(n: number): MultFact[] {
  return ALL_FACTS.filter((f) => f.a === n || f.b === n);
}

export const TABLE_ORDER = [2, 10, 5, 3, 4, 6, 7, 8, 9];

const TABLE_DESCRIPTIONS: Record<number, string> = {
  2: 'Podwajanie: 2, 4, 6, 8…',
  10: 'Dopisz zero: 10, 20, 30…',
  5: 'Co piątkę: 5, 10, 15, 20…',
  3: 'Trójki: 3, 6, 9, 12…',
  4: 'Dwa razy podwój: 4, 8, 12…',
  6: 'Szóstki: 6, 12, 18, 24…',
  7: 'Siódemki: 7, 14, 21, 28…',
  8: 'Ósemki: 8, 16, 24, 32…',
  9: 'Dziewiątki: 9, 18, 27, 36…',
};

export const MULT_STOPS: MultStop[] = [
  ...TABLE_ORDER.map((n, i) => ({
    id: `table-${n}`,
    kind: 'table' as const,
    table: n,
    num: i + 1,
    title: `Razy ${n}`,
    description: TABLE_DESCRIPTIONS[n],
  })),
  {
    id: 'mixed',
    kind: 'mixed',
    num: TABLE_ORDER.length + 1,
    title: 'Mieszanka',
    description: 'Wszystkie tabliczki naraz, z pomocą.',
  },
  {
    id: 'test',
    kind: 'test',
    num: TABLE_ORDER.length + 2,
    title: 'Wielki sprawdzian',
    description: '20 działań bez podpowiedzi.',
  },
];

export function getStopFacts(stop: MultStop): MultFact[] {
  if (stop.kind === 'table' && stop.table) return getTableFacts(stop.table);
  return ALL_FACTS;
}

export function getNextMultStop(progress: MultProgress): MultStop | null {
  return MULT_STOPS.find((s) => (progress.stopStars[s.id] || 0) === 0) ?? null;
}

export function createEmptyMultProgress(): MultProgress {
  return {
    facts: {},
    stopStars: {},
    stars: 0,
    starsSpent: 0,
    completedDates: [],
    bestLightning: 0,
    sessions: 0,
    houseOwned: [],
    housePlaced: [],
    houseTimeOfDay: 'day',
  };
}

function clampInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

/** Sanitizes untrusted localStorage data. */
export function normalizeMultProgress(raw: unknown): MultProgress {
  const base = createEmptyMultProgress();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const r = raw as Record<string, unknown>;

  if (r.facts && typeof r.facts === 'object' && !Array.isArray(r.facts)) {
    for (const [k, v] of Object.entries(r.facts as Record<string, unknown>)) {
      if (!parseFactKey(k) || !v || typeof v !== 'object') continue;
      const s = v as Record<string, unknown>;
      base.facts[k] = {
        box: clampInt(s.box, 0, MAX_BOX),
        correct: clampInt(s.correct, 0, 100000),
        wrong: clampInt(s.wrong, 0, 100000),
      };
    }
  }
  const stopIds = new Set(MULT_STOPS.map((s) => s.id));
  if (r.stopStars && typeof r.stopStars === 'object' && !Array.isArray(r.stopStars)) {
    for (const [k, v] of Object.entries(r.stopStars as Record<string, unknown>)) {
      if (stopIds.has(k)) base.stopStars[k] = clampInt(v, 0, 3);
    }
  }
  base.stars = clampInt(r.stars, 0, 100000);
  base.starsSpent = clampInt(r.starsSpent, 0, 100000);
  base.bestLightning = clampInt(r.bestLightning, 0, 500);
  base.sessions = clampInt(r.sessions, 0, 100000);
  if (Array.isArray(r.completedDates)) {
    base.completedDates = r.completedDates
      .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
      .slice(-400);
  }
  if (Array.isArray(r.houseOwned)) {
    base.houseOwned = Array.from(
      new Set(
        r.houseOwned.filter((id): id is string => typeof id === 'string' && HOUSE_ITEM_IDS.has(id))
      )
    );
  }
  if (Array.isArray(r.housePlaced)) {
    const ownedSet = new Set(base.houseOwned);
    base.housePlaced = Array.from(
      new Set(
        r.housePlaced.filter((id): id is string => typeof id === 'string' && ownedSet.has(id))
      )
    );
  }
  if (r.houseTimeOfDay === 'evening' || r.houseTimeOfDay === 'day') {
    base.houseTimeOfDay = r.houseTimeOfDay;
  }
  return base;
}

export type FactMastery = 'new' | 'hard' | 'learning' | 'mastered';

export function getFactMastery(stat?: MultFactStat): FactMastery {
  if (!stat || stat.correct + stat.wrong === 0) return 'new';
  if (stat.box >= MASTERED_BOX) return 'mastered';
  if (stat.wrong > stat.correct && stat.box === 0) return 'hard';
  return 'learning';
}

export function countMastered(progress: MultProgress, facts: MultFact[] = ALL_FACTS): number {
  return facts.filter((f) => (progress.facts[f.key]?.box ?? 0) >= MASTERED_BOX).length;
}

/**
 * Records one answer. `helped` (the child opened the dot picture) means the
 * card stays where it is: no penalty, but no promotion either.
 */
export function applyAnswer(
  stat: MultFactStat | undefined,
  correct: boolean,
  helped = false
): MultFactStat {
  const prev = stat ?? { box: 0, correct: 0, wrong: 0 };
  if (!correct) {
    return { box: Math.max(0, prev.box - 2), correct: prev.correct, wrong: prev.wrong + 1 };
  }
  return {
    box: helped ? prev.box : Math.min(MAX_BOX, prev.box + 1),
    correct: prev.correct + 1,
    wrong: prev.wrong,
  };
}

/** Weight for picking a fact: unknown and wrong facts come up far more often. */
export function factWeight(stat?: MultFactStat): number {
  if (!stat) return 6;
  return 1 + (MAX_BOX - stat.box) * 2 + Math.min(stat.wrong, 4);
}

function weightedPick<T>(items: T[], weights: number[], rng: Rng): number {
  const total = weights.reduce((s, w) => s + w, 0);
  let roll = rng() * total;
  for (let i = 0; i < items.length; i += 1) {
    roll -= weights[i];
    if (roll < 0) return i;
  }
  return items.length - 1;
}

/**
 * Picks `count` facts from `pool`, weighted toward weak facts, without
 * repeating a fact until every fact of the pool has been used.
 */
export function pickFacts(
  pool: MultFact[],
  progress: MultProgress,
  count: number,
  rng: Rng
): MultFact[] {
  if (pool.length === 0) return [];
  const result: MultFact[] = [];
  let remaining = [...pool];
  while (result.length < count) {
    if (remaining.length === 0) remaining = [...pool];
    const weights = remaining.map((f) => factWeight(progress.facts[f.key]));
    const idx = weightedPick(remaining, weights, rng);
    const picked = remaining[idx];
    // avoid the same fact twice in a row when the pool restarts
    if (result.length > 0 && result[result.length - 1].key === picked.key && remaining.length > 1) {
      continue;
    }
    result.push(picked);
    remaining.splice(idx, 1);
  }
  return result;
}

function shuffle<T>(list: T[], rng: Rng): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Plausible wrong answers: neighbouring rows/columns, a + b, off-by-one. */
export function buildProductChoices(fact: MultFact, rng: Rng, count = 4): number[] {
  const { a, b, product } = fact;
  const candidates = [
    a * (b + 1),
    a * (b - 1),
    (a + 1) * b,
    (a - 1) * b,
    a + b,
    product + 1,
    product - 1,
    product + 2,
    product - 2,
    product + 10,
  ];
  const wrong = shuffle(
    Array.from(new Set(candidates.filter((n) => n > 0 && n !== product && n <= 100))),
    rng
  ).slice(0, count - 1);
  let pad = 3;
  while (wrong.length < count - 1) {
    const n = product + pad;
    if (n !== product && !wrong.includes(n)) wrong.push(n);
    pad += 1;
  }
  return shuffle([product, ...wrong], rng);
}

/** Choices for a × ? = product: the missing factor b. */
export function buildFactorChoices(fact: MultFact, rng: Rng, count = 4): number[] {
  const { b } = fact;
  const candidates = [b - 1, b + 1, b - 2, b + 2, b - 3, b + 3].filter(
    (n) => n >= 1 && n <= MAX_FACTOR && n !== b
  );
  const wrong = shuffle(Array.from(new Set(candidates)), rng).slice(0, count - 1);
  if (wrong.length < count - 1) {
    const rest = shuffle(
      Array.from({ length: MAX_FACTOR }, (_, i) => i + 1).filter(
        (n) => n !== b && !wrong.includes(n)
      ),
      rng
    );
    wrong.push(...rest.slice(0, count - 1 - wrong.length));
  }
  return shuffle([b, ...wrong], rng).sort((x, y) => x - y);
}

/** Addition tiles carry a whole fact: a × b → a * 100 + b. */
export function encodeFactChoice(a: number, b: number): number {
  return a * 100 + b;
}

export function decodeFactChoice(value: number): { a: number; b: number } {
  return { a: Math.floor(value / 100), b: value % 100 };
}

/** Can this fact be asked as the given question type? */
export function canAskAs(fact: MultFact, type: MultQuestionType): boolean {
  switch (type) {
    case 'sequence':
      return fact.b >= 2;
    case 'addition':
      return fact.a >= 2 && fact.a <= 7 && fact.b >= 2;
    case 'story':
      return canTellStory(fact.a, fact.b);
    default:
      return true;
  }
}

/** Multiplications that look like b + b + … but do not equal it. */
export function buildAdditionChoices(fact: MultFact, rng: Rng, count = 4): number[] {
  const { a, b, product } = fact;
  const candidates: [number, number][] = [
    [a + 1, b],
    [a - 1, b],
    [a + 2, b],
    [a - 2, b],
    [a, b + 1],
    [a, b - 1],
  ];
  const wrong: number[] = [];
  for (const [x, y] of shuffle(candidates, rng)) {
    if (wrong.length >= count - 1) break;
    if (!isValidFact(x, y) || x * y === product) continue;
    const code = encodeFactChoice(x, y);
    if (!wrong.includes(code)) wrong.push(code);
  }
  return shuffle([encodeFactChoice(a, b), ...wrong], rng);
}

/** Counting by b with a × b somewhere in a window of four terms. */
export function buildSequence(fact: MultFact, rng: Rng): { terms: number[]; gapIndex: number } {
  const step = fact.b;
  const maxK = Math.min(MAX_FACTOR, Math.floor(MAX_PRODUCT / step));
  const lowest = Math.max(1, fact.a - 3);
  const highest = Math.min(fact.a, maxK - 3);
  // a ≤ maxK for every valid fact, so lowest ≤ highest
  const start = lowest + Math.floor(rng() * (highest - lowest + 1));
  const terms = Array.from({ length: 4 }, (_, i) => (start + i) * step);
  return { terms, gapIndex: fact.a - start };
}

/** Fill in the details of one question of the given type. */
export function makeQuestion(fact: MultFact, type: MultQuestionType, rng: Rng): MultQuestion {
  const t: MultQuestionType = canAskAs(fact, type) ? type : 'product';
  switch (t) {
    case 'missing':
      return { fact, type: t, answer: fact.b, choices: buildFactorChoices(fact, rng) };
    case 'dots':
      return {
        fact,
        type: t,
        answer: fact.product,
        choices: buildProductChoices(fact, rng).sort((x, y) => x - y),
      };
    case 'truefalse': {
      const honest = rng() < 0.5;
      const wrong = buildProductChoices(fact, rng).filter((n) => n !== fact.product);
      const shown = honest || wrong.length === 0 ? fact.product : wrong[0];
      return { fact, type: t, answer: shown === fact.product ? 1 : 0, choices: [1, 0], shown };
    }
    case 'sequence': {
      const { terms, gapIndex } = buildSequence(fact, rng);
      return { fact, type: t, answer: fact.product, terms, gapIndex };
    }
    case 'addition':
      return {
        fact,
        type: t,
        answer: encodeFactChoice(fact.a, fact.b),
        choices: buildAdditionChoices(fact, rng),
      };
    case 'story':
      return {
        fact,
        type: t,
        answer: fact.product,
        story: STORY_IDS[Math.floor(rng() * STORY_IDS.length)],
      };
    default:
      return { fact, type: 'product', answer: fact.product };
  }
}

/** Which kinds of questions are sprinkled into a round. */
export type QuestionMix = 'product' | 'missing' | 'varied' | 'test';

// most picky first, so each finds a fact it can use
const VARIED_TYPES: MultQuestionType[] = ['addition', 'story', 'sequence', 'dots', 'truefalse'];
const TEST_TYPES: MultQuestionType[] = ['truefalse', 'sequence', 'story', 'truefalse', 'story', 'sequence'];

/**
 * Pick facts, then give some of them a different question type. In a varied
 * round every new type shows up once (and the first question stays a plain
 * a × b = ?), so no two rounds feel the same.
 */
export function buildQuestions(
  pool: MultFact[],
  progress: MultProgress,
  count: number,
  rng: Rng,
  options: { mix?: QuestionMix; withChoices?: boolean } = {}
): MultQuestion[] {
  const mix = options.mix ?? 'product';
  const facts = pickFacts(pool, progress, count, rng);
  if (mix === 'missing') return facts.map((f) => makeQuestion(f, 'missing', rng));

  const types: MultQuestionType[] = facts.map(() => 'product');
  if (mix === 'varied' || mix === 'test') {
    const wanted = mix === 'varied' ? VARIED_TYPES : TEST_TYPES;
    // varied: about half the round; test: six of twenty
    const limit = mix === 'varied' ? Math.max(1, Math.round(facts.length / 2)) : wanted.length;
    const free = shuffle(
      facts.map((_, i) => i).filter((i) => i > 0),
      rng
    );
    let placed = 0;
    for (let w = 0; placed < limit && w < wanted.length * 2; w += 1) {
      const type = wanted[w % wanted.length];
      const slot = free.findIndex((i) => canAskAs(facts[i], type));
      if (slot === -1) continue;
      types[free[slot]] = type;
      free.splice(slot, 1);
      placed += 1;
    }
  }
  return facts.map((fact, i) => {
    const q = makeQuestion(fact, types[i], rng);
    if (q.type === 'product' && options.withChoices) q.choices = buildProductChoices(fact, rng);
    return q;
  });
}

/** Lightning pool: every table already started plus the next one, at least ×2 and ×10. */
export function getLightningPool(progress: MultProgress): MultFact[] {
  const tables = new Set<number>([2, 10]);
  for (const stop of MULT_STOPS) {
    if (stop.kind !== 'table' || !stop.table) continue;
    tables.add(stop.table);
    if ((progress.stopStars[stop.id] || 0) === 0) break;
  }
  return ALL_FACTS.filter((f) => tables.has(f.a) || tables.has(f.b));
}

/** Weakest facts that have been seen at least once. */
export function getTrickyFacts(progress: MultProgress, limit = 12): MultFact[] {
  return ALL_FACTS.filter((f) => {
    const s = progress.facts[f.key];
    return s && s.wrong > 0 && s.box < MASTERED_BOX;
  })
    .sort((x, y) => {
      const sx = progress.facts[x.key]!;
      const sy = progress.facts[y.key]!;
      return sx.box - sy.box || sy.wrong - sx.wrong;
    })
    .slice(0, limit);
}

export function starsForPractice(total: number, mistakes: number): number {
  if (total <= 0) return 0;
  if (mistakes <= Math.floor(total * 0.1)) return 3;
  if (mistakes <= Math.floor(total * 0.3)) return 2;
  return 1;
}

export function starsForTest(total: number, correct: number): number {
  if (total <= 0) return 0;
  const ratio = correct / total;
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.75) return 2;
  if (ratio >= 0.5) return 1;
  return 0;
}

export function starsForLightning(score: number): number {
  if (score >= 20) return 3;
  if (score >= 12) return 2;
  if (score >= 5) return 1;
  return 0;
}

/** "4 + 4 + 4 = 12": a groups of b. */
export function repeatedAdditionText(fact: MultFact): string {
  return `${Array.from({ length: fact.a }, () => fact.b).join(' + ')} = ${fact.product}`;
}

/** "4 + 4 + 4 = ?": repeated addition hint without revealing the product. */
export function repeatedAdditionPrompt(fact: MultFact): string {
  return `${Array.from({ length: fact.a }, () => fact.b).join(' + ')} = ?`;
}

/** "4, 8, 12": counting by b, a times. */
export function skipCountSequence(fact: MultFact): number[] {
  return Array.from({ length: fact.a }, (_, i) => (i + 1) * fact.b);
}

export function speakableQuestion(q: MultQuestion): string {
  switch (q.type) {
    case 'missing':
      return `${q.fact.a} razy ile to ${q.fact.product}?`;
    case 'dots':
      return 'Ile jest koralików?';
    case 'truefalse':
      return 'Czy to prawda?';
    case 'sequence':
      return 'Jaka liczba pasuje w puste miejsce?';
    case 'addition':
      return 'Które mnożenie pasuje do tego dodawania?';
    case 'story':
      return q.story ? storySentences(q.story, q.fact.a, q.fact.b).join(' ') : '';
    default:
      return `Ile to ${q.fact.a} razy ${q.fact.b}?`;
  }
}

/** Instruction clips for the newer question types. */
export const ASK_CLIPS: Record<string, string> = {
  'ask:dots': 'Ile jest koralików?',
  'ask:tf': 'Czy to prawda?',
  'ask:seq': 'Jaka liczba pasuje w puste miejsce?',
  'ask:add': 'Które mnożenie pasuje do tego dodawania?',
};

/** Keys of the recorded clips that read this question (see data/mathPlAudioSprite). */
export function questionClipKeys(q: MultQuestion): string[] {
  switch (q.type) {
    case 'missing':
      return [`r:${q.fact.key}`];
    case 'dots':
      return ['ask:dots'];
    case 'truefalse':
      return ['ask:tf'];
    case 'sequence':
      return ['ask:seq'];
    case 'addition':
      return ['ask:add'];
    case 'story':
      return q.story ? storyClipKeys(q.story, q.fact.a, q.fact.b) : [];
    default:
      return [`q:${q.fact.key}`];
  }
}

/** Key of the clip that reads a plain a × b or a × ? question. */
export function questionClipKey(q: MultQuestion): string {
  return `${q.type === 'missing' ? 'r' : 'q'}:${q.fact.key}`;
}

export function answerClipKey(fact: MultFact): string {
  return `a:${fact.a}x${fact.b}`;
}

export function speakableAnswer(fact: MultFact): string {
  return `${fact.a} razy ${fact.b} to ${fact.product}`;
}

/** "4 rzędy po 8 kropek" — Polish number agreement for the dot picture. */
export function dotRowsText(rows: number, cols: number): string {
  const r = rows === 1 ? 'rząd' : rows < 5 ? 'rzędy' : 'rzędów';
  const c = cols === 1 ? 'kropce' : cols < 5 ? 'kropki' : 'kropek';
  return `${rows} ${r} po ${cols} ${c}`;
}
