import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_FACTS,
  MULT_STOPS,
  applyAnswer,
  buildFactorChoices,
  buildProductChoices,
  buildQuestions,
  createEmptyMultProgress,
  getFactMastery,
  getLightningPool,
  getNextMultStop,
  getTableFacts,
  getTrickyFacts,
  normalizeMultProgress,
  parseFactKey,
  pickFacts,
  repeatedAdditionPrompt,
  repeatedAdditionText,
  dotRowsText,
  ASK_CLIPS,
  canAskAs,
  decodeFactChoice,
  makeQuestion,
  starsForPractice,
  starsForTest,
} from './multiplication';
import { STORY_IDS, storySentences } from '../data/mathStories';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('facts cover factors 1–10 with product at most 65', () => {
  assert.ok(ALL_FACTS.every((f) => f.product <= 65 && f.a >= 1 && f.b >= 1 && f.a <= 10 && f.b <= 10));
  assert.equal(ALL_FACTS.length, 90);
  assert.ok(ALL_FACTS.some((f) => f.key === '5x10'));
  assert.ok(ALL_FACTS.some((f) => f.key === '8x8'));
  assert.ok(ALL_FACTS.some((f) => f.key === '9x7'));
  assert.ok(!ALL_FACTS.some((f) => f.key === '7x10'));
  assert.ok(!ALL_FACTS.some((f) => f.key === '9x9'));
  assert.equal(new Set(ALL_FACTS.map((f) => f.key)).size, ALL_FACTS.length);
});

test('table facts include both orders and stay in range', () => {
  const seven = getTableFacts(7);
  assert.ok(seven.some((f) => f.key === '7x3') && seven.some((f) => f.key === '3x7'));
  assert.ok(seven.every((f) => f.a === 7 || f.b === 7));
  assert.ok(seven.some((f) => f.key === '7x9'));
  assert.ok(!seven.some((f) => f.key === '7x10'));
});

test('every table stop has facts', () => {
  for (const stop of MULT_STOPS) {
    if (stop.kind === 'table') assert.ok(getTableFacts(stop.table!).length >= 8, stop.id);
  }
});

test('choices contain the answer once and no duplicates', () => {
  for (let seed = 1; seed < 40; seed += 1) {
    const rng = seeded(seed);
    for (const fact of ALL_FACTS) {
      const c = buildProductChoices(fact, rng);
      assert.equal(c.length, 4);
      assert.equal(new Set(c).size, 4);
      assert.equal(c.filter((n) => n === fact.product).length, 1);
      assert.ok(c.every((n) => n > 0));
      const f = buildFactorChoices(fact, rng);
      assert.equal(new Set(f).size, f.length);
      assert.ok(f.includes(fact.b));
      assert.equal(f.length, 4);
    }
  }
});

test('pickFacts does not repeat a fact before the pool is used up', () => {
  const pool = getTableFacts(2);
  const picked = pickFacts(pool, createEmptyMultProgress(), pool.length, seeded(3));
  assert.equal(new Set(picked.map((f) => f.key)).size, pool.length);
  const many = pickFacts(pool, createEmptyMultProgress(), 40, seeded(9));
  for (let i = 1; i < many.length; i += 1) assert.notEqual(many[i].key, many[i - 1].key);
});

test('weak facts are picked more often than mastered ones', () => {
  const p = createEmptyMultProgress();
  const pool = getTableFacts(3);
  for (const f of pool) p.facts[f.key] = { box: 5, correct: 9, wrong: 0 };
  p.facts['3x4'] = { box: 0, correct: 1, wrong: 4 };
  let hits = 0;
  const rng = seeded(11);
  for (let i = 0; i < 300; i += 1) {
    if (pickFacts(pool, p, 1, rng)[0].key === '3x4') hits += 1;
  }
  // uniform would be 300 / pool.length ≈ 16
  assert.ok(hits > 50, `hits=${hits}`);
});

test('Leitner boxes: correct promotes, wrong demotes, help holds', () => {
  let s = applyAnswer(undefined, true);
  assert.deepEqual(s, { box: 1, correct: 1, wrong: 0 });
  s = applyAnswer(s, true, true);
  assert.equal(s.box, 1);
  s = applyAnswer({ box: 4, correct: 4, wrong: 0 }, false);
  assert.equal(s.box, 2);
  assert.equal(getFactMastery(undefined), 'new');
  assert.equal(getFactMastery({ box: 3, correct: 3, wrong: 0 }), 'mastered');
  assert.equal(getFactMastery({ box: 0, correct: 0, wrong: 2 }), 'hard');
});

test('questions: missing-factor answer is the second factor', () => {
  const qs = buildQuestions(getTableFacts(5), createEmptyMultProgress(), 10, seeded(5), {
    mix: 'missing',
  });
  assert.equal(qs.length, 10);
  for (const q of qs) {
    assert.equal(q.answer, q.fact.b);
    assert.ok(q.choices!.includes(q.fact.b));
  }
});

test('normalizeMultProgress drops junk and clamps values', () => {
  const p = normalizeMultProgress({
    facts: { '3x4': { box: 99, correct: 2, wrong: -1 }, '9x9': { box: 1 }, junk: {} },
    stopStars: { 'table-2': 7, evil: 3 },
    stars: -5,
    starsSpent: 12,
    completedDates: ['2026-01-01', 'nope', 3],
  });
  assert.deepEqual(Object.keys(p.facts), ['3x4']);
  assert.equal(p.facts['3x4'].box, 5);
  assert.equal(p.facts['3x4'].wrong, 0);
  assert.deepEqual(p.stopStars, { 'table-2': 3 });
  assert.equal(p.stars, 0);
  assert.equal(p.starsSpent, 12);
  assert.equal(normalizeMultProgress({ starsSpent: -4 }).starsSpent, 0);
  assert.equal(normalizeMultProgress({ starsSpent: Number.NaN }).starsSpent, 0);
  assert.deepEqual(p.completedDates, ['2026-01-01']);
  assert.deepEqual(normalizeMultProgress('x'), createEmptyMultProgress());
  assert.equal(parseFactKey('__proto__'), null);
});

test('next stop, lightning pool and tricky facts', () => {
  const p = createEmptyMultProgress();
  assert.equal(getNextMultStop(p)?.id, 'table-2');
  p.stopStars['table-2'] = 2;
  assert.equal(getNextMultStop(p)?.id, 'table-10');
  const pool = getLightningPool(p);
  assert.ok(pool.every((f) => [2, 10].includes(f.a) || [2, 10].includes(f.b)));
  p.facts['2x3'] = { box: 0, correct: 0, wrong: 2 };
  p.facts['2x4'] = { box: 4, correct: 4, wrong: 1 };
  assert.deepEqual(getTrickyFacts(p).map((f) => f.key), ['2x3']);
});

test('stars and helper texts', () => {
  assert.equal(starsForPractice(10, 1), 3);
  assert.equal(starsForPractice(10, 3), 2);
  assert.equal(starsForPractice(10, 6), 1);
  assert.equal(starsForTest(20, 18), 3);
  assert.equal(starsForTest(20, 9), 0);
  assert.equal(repeatedAdditionText({ a: 3, b: 4, product: 12, key: '3x4' }), '4 + 4 + 4 = 12');
  assert.equal(repeatedAdditionPrompt({ a: 3, b: 4, product: 12, key: '3x4' }), '4 + 4 + 4 = ?');
});

test('dot picture text agrees in number', () => {
  assert.equal(dotRowsText(2, 8), '2 rzędy po 8 kropek');
  assert.equal(dotRowsText(4, 2), '4 rzędy po 2 kropki');
  assert.equal(dotRowsText(5, 1), '5 rzędów po 1 kropce');
});

test('every fact, riddle and greeting has a recorded Polish clip', async () => {
  const { MATH_PL_SPRITE } = await import('../data/mathPlAudioSprite');
  const { MULT_STOPS: stops, questionClipKey, answerClipKey } = await import('./multiplication');
  for (const fact of ALL_FACTS) {
    assert.ok(MATH_PL_SPRITE[questionClipKey({ fact, type: 'product', answer: fact.product })], fact.key);
    assert.ok(MATH_PL_SPRITE[questionClipKey({ fact, type: 'missing', answer: fact.b })], fact.key);
    assert.ok(MATH_PL_SPRITE[answerClipKey(fact)], fact.key);
  }
  for (const s of stops) assert.ok(MATH_PL_SPRITE[`greet:${s.id}`], s.id);
  // Every running total the interactive dot array can announce (k rows × b dots).
  for (const fact of ALL_FACTS) {
    for (let rows = 1; rows <= fact.a; rows++) {
      assert.ok(MATH_PL_SPRITE[`n:${rows * fact.b}`], `n:${rows * fact.b}`);
    }
  }
  for (const k of Object.keys(ASK_CLIPS)) assert.ok(MATH_PL_SPRITE[k], k);
  for (const id of STORY_IDS) {
    assert.ok(MATH_PL_SPRITE[`story:${id}:q`], id);
    for (let n = 2; n <= 10; n++) {
      assert.ok(MATH_PL_SPRITE[`story:${id}:c:${n}`], `${id} c ${n}`);
      assert.ok(MATH_PL_SPRITE[`story:${id}:i:${n}`], `${id} i ${n}`);
    }
  }
  for (const k of ['greet:go', 'greet:done', 'celebrate:3', 'celebrate:ok', 'celebrate:try', 'lightning:record', 'lightning:fast', 'riddle:almost']) {
    assert.ok(MATH_PL_SPRITE[k], k);
  }
  let prevEnd = -1;
  for (const [k, [start, end]] of Object.entries(MATH_PL_SPRITE)) {
    assert.ok(start >= prevEnd && end - start > 0.4 && end - start < 5, k);
    prevEnd = end;
  }
});

test('varied rounds mix every new question type, first question stays plain', () => {
  let complete = 0;
  for (let seed = 1; seed <= 200; seed += 1) {
    const qs = buildQuestions(ALL_FACTS, createEmptyMultProgress(), 10, seeded(seed), { mix: 'varied' });
    assert.equal(qs.length, 10);
    assert.equal(qs[0].type, 'product');
    const types = new Set(qs.map((q) => q.type));
    // a type may be skipped only when no picked fact suits it (rare)
    assert.ok(types.size >= 5, `seed ${seed}: ${[...types]}`);
    if (types.size === 6) complete += 1;
  }
  assert.ok(complete >= 190, `complete=${complete}`);
});

test('table rounds still get variety (×2 and ×10 facts)', () => {
  for (const n of [2, 10, 9]) {
    const qs = buildQuestions(getTableFacts(n), createEmptyMultProgress(), 10, seeded(n), { mix: 'varied' });
    assert.ok(new Set(qs.map((q) => q.type)).size >= 4, `table ${n}`);
  }
});

test('every question type is answerable and consistent', () => {
  const rng = seeded(11);
  for (const fact of ALL_FACTS) {
    for (const type of ['product', 'missing', 'dots', 'truefalse', 'sequence', 'addition', 'story'] as const) {
      const q = makeQuestion(fact, type, rng);
      if (!canAskAs(fact, type)) {
        assert.equal(q.type, 'product');
        continue;
      }
      switch (q.type) {
        case 'dots':
        case 'missing':
          assert.ok(q.choices!.includes(q.answer));
          assert.equal(q.choices!.length, 4);
          break;
        case 'truefalse':
          assert.equal(q.answer, q.shown === fact.product ? 1 : 0);
          break;
        case 'sequence': {
          const terms = q.terms!;
          assert.equal(terms.length, 4);
          assert.equal(terms[q.gapIndex!], fact.product);
          assert.ok(terms.every((t, i) => t === terms[0] + i * fact.b && t <= 65 && t > 0));
          break;
        }
        case 'addition': {
          assert.ok(q.choices!.includes(q.answer));
          assert.equal(q.choices!.length, 4, fact.key);
          // no other tile may also equal the sum
          for (const c of q.choices!) {
            const { a, b } = decodeFactChoice(c);
            if (c !== q.answer) assert.notEqual(a * b, fact.product);
          }
          break;
        }
        case 'story':
          assert.ok(q.story);
          assert.equal(q.answer, fact.product);
          break;
        default:
          break;
      }
    }
  }
});

test('Polish word problems agree in number and gender', () => {
  assert.deepEqual(storySentences('apples', 3, 4), [
    'Iskierka ma trzy koszyki.',
    'W każdym są cztery jabłka.',
    'Ile jabłek jest razem?',
  ]);
  assert.deepEqual(storySentences('apples', 5, 7).slice(0, 2), [
    'Iskierka ma pięć koszyków.',
    'W każdym jest siedem jabłek.',
  ]);
  assert.deepEqual(storySentences('carrots', 2, 2).slice(0, 2), [
    'W ogródku są dwie grządki.',
    'Na każdej rosną dwie marchewki.',
  ]);
  assert.deepEqual(storySentences('cookies', 6, 3).slice(0, 2), [
    'Na stole stoi sześć talerzy.',
    'Na każdym leżą trzy ciastka.',
  ]);
});

test('Domek Iskierki: normalizeMultProgress whitelists stage IDs and ensures placed subset of owned', () => {
  const p = normalizeMultProgress({
    houseOwned: ['house-stage-1', 'house-stage-1', 'evil-item', '__proto__', 123],
    housePlaced: ['house-stage-1', 'house-stage-2', 'evil-item'],
    houseTimeOfDay: 'evening',
  });
  assert.deepEqual(p.houseOwned, ['house-stage-1']);
  assert.deepEqual(p.housePlaced, ['house-stage-1']);
  assert.equal(p.houseTimeOfDay, 'evening');

  const badTime = normalizeMultProgress({ houseTimeOfDay: 'midnight' });
  assert.equal(badTime.houseTimeOfDay, 'day');
});

test('Domek Iskierki: full-scene upgrades unlock via stars or milestones and resolve active painting', async () => {
  const {
    HOUSE_CATALOG,
    HOUSE_STARTER_STAGE_ID,
    canUnlockHouseItem,
    getActiveHouseStageId,
    getClaimableHouseItems,
    getHighestOwnedDayStageId,
    getHouseItemById,
    getHouseMilestoneProgress,
  } = await import('../data/mathHouseCatalog');

  assert.equal(HOUSE_CATALOG.length, 5);

  const empty = createEmptyMultProgress();
  assert.deepEqual(getClaimableHouseItems(empty), []);
  assert.equal(getActiveHouseStageId(empty), HOUSE_STARTER_STAGE_ID);

  const stage1 = getHouseItemById('house-stage-1')!;
  assert.equal(canUnlockHouseItem(stage1, empty, 2), false);
  assert.equal(canUnlockHouseItem(stage1, empty, 3), true);

  const stage2 = getHouseItemById('house-stage-2')!;
  assert.equal(getHouseMilestoneProgress(stage2, empty)?.met, false);
  assert.equal(canUnlockHouseItem(stage2, empty, 99), false);

  // Completing 2 stops makes Stage 2 (Biblioteczka i Sówka Mądrala) claimable for free
  const twoStops = { ...empty, stopStars: { 'table-2': 3, 'table-10': 2 } };
  assert.equal(getHouseMilestoneProgress(stage2, twoStops)?.met, true);
  assert.equal(canUnlockHouseItem(stage2, twoStops, 0), true);
  assert.deepEqual(
    getClaimableHouseItems(twoStops).map((i) => i.id),
    ['house-stage-2']
  );

  // Claiming Stage 2 updates active cottage painting and removes it from claimable
  const claimed = { ...twoStops, houseOwned: ['house-stage-2'], housePlaced: ['house-stage-2'] };
  assert.deepEqual(getClaimableHouseItems(claimed), []);
  assert.equal(getActiveHouseStageId(claimed), 'house-stage-2');

  // Completing 5 stops unlocks Stage 4 (Domek Mistrzyni)
  const fiveStops = {
    ...empty,
    stopStars: { 'table-2': 3, 'table-10': 3, 'table-5': 3, 'table-3': 2, 'table-4': 2 },
  };
  const stage4 = getHouseItemById('house-stage-4')!;
  assert.equal(getHouseMilestoneProgress(stage4, fiveStops)?.met, true);

  // Stage 5 requires Stage 4 first
  const stage5 = getHouseItemById('house-stage-5')!;
  assert.equal(canUnlockHouseItem(stage5, empty, 99), false);
  assert.equal(canUnlockHouseItem(stage5, { ...empty, houseOwned: ['house-stage-4'] }, 5), true);

  // Highest daytime stage resolves safely even if Stage 4 is missing
  assert.equal(getHighestOwnedDayStageId({ ...empty, houseOwned: ['house-stage-5'] }), HOUSE_STARTER_STAGE_ID);
  assert.equal(
    getHighestOwnedDayStageId({ ...empty, houseOwned: ['house-stage-1', 'house-stage-5'] }),
    'house-stage-1'
  );
});


