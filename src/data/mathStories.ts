// Short word problems for the multiplication branch: "A containers, B items in
// each — how many items?". Each story is three whole sentences, every one
// recorded as its own clip (story:<id>:c:<A>, story:<id>:i:<B>, story:<id>:q),
// so the narration is natural Polish, not spliced words. The same text is shown
// on screen and used to generate the recordings.

export type StoryId = 'apples' | 'cookies' | 'carrots';

type Gender = 'masc' | 'fem' | 'neut';

interface NounForms {
  gender: Gender;
  /** 2–4: "dwa koszyki" */
  few: string;
  /** 5–10: "pięć koszyków" */
  many: string;
}

interface StoryTemplate {
  id: StoryId;
  container: NounForms;
  item: NounForms;
  /** verb before the container count: [2–4, 5–10] */
  containerVerb: [string, string];
  /** verb before the item count: [2–4, 5–10] */
  itemVerb: [string, string];
  containerSentence: (verb: string, count: string) => string;
  itemSentence: (verb: string, count: string) => string;
  question: string;
  /** picture: container label colour + item emoji */
  itemEmoji: string;
  containerLabel: string;
}

const NUM_MASC_NEUT = ['', '', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć', 'dziesięć'];
const NUM_FEM = ['', '', 'dwie', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć', 'dziesięć'];

function countPhrase(n: number, noun: NounForms): string {
  const word = noun.gender === 'fem' ? NUM_FEM[n] : NUM_MASC_NEUT[n];
  return `${word} ${n <= 4 ? noun.few : noun.many}`;
}

function verbFor(n: number, verbs: [string, string]): string {
  return n <= 4 ? verbs[0] : verbs[1];
}

export const STORY_TEMPLATES: Record<StoryId, StoryTemplate> = {
  apples: {
    id: 'apples',
    container: { gender: 'masc', few: 'koszyki', many: 'koszyków' },
    item: { gender: 'neut', few: 'jabłka', many: 'jabłek' },
    containerVerb: ['ma', 'ma'],
    itemVerb: ['są', 'jest'],
    containerSentence: (verb, count) => `Iskierka ${verb} ${count}.`,
    itemSentence: (verb, count) => `W każdym ${verb} ${count}.`,
    question: 'Ile jabłek jest razem?',
    itemEmoji: '🍎',
    containerLabel: 'koszyk',
  },
  cookies: {
    id: 'cookies',
    container: { gender: 'masc', few: 'talerze', many: 'talerzy' },
    item: { gender: 'neut', few: 'ciastka', many: 'ciastek' },
    containerVerb: ['stoją', 'stoi'],
    itemVerb: ['leżą', 'leży'],
    containerSentence: (verb, count) => `Na stole ${verb} ${count}.`,
    itemSentence: (verb, count) => `Na każdym ${verb} ${count}.`,
    question: 'Ile jest wszystkich ciastek?',
    itemEmoji: '🍪',
    containerLabel: 'talerz',
  },
  carrots: {
    id: 'carrots',
    container: { gender: 'fem', few: 'grządki', many: 'grządek' },
    item: { gender: 'fem', few: 'marchewki', many: 'marchewek' },
    containerVerb: ['są', 'jest'],
    itemVerb: ['rosną', 'rośnie'],
    containerSentence: (verb, count) => `W ogródku ${verb} ${count}.`,
    itemSentence: (verb, count) => `Na każdej ${verb} ${count}.`,
    question: 'Ile marchewek rośnie w ogródku?',
    itemEmoji: '🥕',
    containerLabel: 'grządka',
  },
};

export const STORY_IDS = Object.keys(STORY_TEMPLATES) as StoryId[];

/** Counts a story can use for containers and items. */
export const STORY_MIN = 2;
export const STORY_MAX = 10;

export function canTellStory(a: number, b: number): boolean {
  return a >= STORY_MIN && b >= STORY_MIN && a <= STORY_MAX && b <= STORY_MAX;
}

export function storyContainerSentence(id: StoryId, n: number): string {
  const t = STORY_TEMPLATES[id];
  return t.containerSentence(verbFor(n, t.containerVerb), countPhrase(n, t.container));
}

export function storyItemSentence(id: StoryId, n: number): string {
  const t = STORY_TEMPLATES[id];
  return t.itemSentence(verbFor(n, t.itemVerb), countPhrase(n, t.item));
}

/** The three sentences of a story about a containers with b items each. */
export function storySentences(id: StoryId, a: number, b: number): [string, string, string] {
  return [storyContainerSentence(id, a), storyItemSentence(id, b), STORY_TEMPLATES[id].question];
}

export function storyClipKeys(id: StoryId, a: number, b: number): [string, string, string] {
  return [`story:${id}:c:${a}`, `story:${id}:i:${b}`, `story:${id}:q`];
}
