import test from 'node:test';
import assert from 'node:assert/strict';

import { LEVELS, MESSAGE, START_PROGRAMS, getLevel } from '../public/js/levels.js';
import { SKINS, newlyUnlocked, nextSkin, unlockedSkins } from '../public/js/skins.js';
import { HINTS, SOLUTIONS } from '../public/js/hints.js';
import { MATH_PROBLEMS, SUBJECTS, getMathProblem, buildMathQuiz } from '../public/js/math.js';
import { WORDS, getWord, masteryState } from '../public/js/words.js';
import {
  parseLevel,
  createRunState,
  runProgram,
  buildQuiz,
  evaluateStars,
  allCoresCollected,
} from '../public/js/engine.js';
import { parseCode, programToCode, countNodes, addNode, removeAt, containerAt } from '../public/js/program.js';
import {
  SAVE_KEY,
  defaultSave,
  loadSave,
  saveToStorage,
  exportSaveCode,
  decodeSaveCode,
  recordLevelResult,
  recordWordSeen,
  recordWordAnswer,
  sanitizeName,
  isLevelUnlocked,
  totalStars,
} from '../public/js/save.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

test('all word ids referenced by levels exist and levels parse', () => {
  for (const level of LEVELS) {
    const parsed = parseLevel(level);
    for (const id of [...level.cores, ...level.gates.map((gate) => gate.word).filter(Boolean), ...level.reviewWords]) {
      assert.ok(WORDS[id], `missing word ${id}`);
      getWord(id);
    }
    assert.equal(parsed.cores.length, level.cores.length);
    assert.ok(parsed.gates.length === level.gates.length);
  }
});

test('level 1 rejects a crash into a wall without mutating program state', async () => {
  const level = getLevel(1);
  const state = createRunState(parseLevel(level));
  await runProgram(state, [{ type: 'left' }, { type: 'move' }]);
  assert.equal(state.status, 'crashed');
  assert.match(state.message, /wall/);
  assert.equal(state.flaws, 1);
  assert.equal(state.collected.length, 0);
});

// Sector 2 up to its only gate: 2 moves, turn, 2 moves.
const GATE_WALK = ['move', 'move', 'right', 'move', 'move'].map((type) => ({ type }));

test('gate hook receives gate info, counts mistakes, and supports cancelling', async () => {
  const level = getLevel(2);
  const state = createRunState(parseLevel(level));
  const gateEvents = [];
  const result = await runProgram(state, GATE_WALK, {
    onGate: async (gate) => {
      gateEvents.push(gate.wordId);
      return { solved: true, mistakes: 1 };
    },
  });
  assert.equal(result.status, 'incomplete');
  assert.deepEqual(gateEvents, ['tov']);
  assert.equal(result.flaws, 1);
  assert.equal(result.gates[0].solved, true);

  const state2 = createRunState(parseLevel(level));
  await runProgram(state2, GATE_WALK, {
    onGate: async () => ({ solved: false, cancelled: true, mistakes: 0 }),
  });
  assert.equal(state2.status, 'stopped');
  assert.equal(state2.gates[0].solved, false);
});

test('parseCode validates syntax and round-trips blocks', () => {
  const good = parseCode(`
    # comment
    move
    repeat 3 {
      zap
      if wall_ahead { right } else { move }
    }
    if glitch_ahead { zap }
  `);
  assert.equal(good.error, null);
  assert.equal(countNodes(good.program), 8);
  const text = programToCode(good.program);
  const roundTrip = parseCode(text);
  assert.equal(roundTrip.error, null);
  assert.deepEqual(roundTrip.program, good.program);

  for (const [bad, pattern] of [
    ['move\nrepeat x { move }', /repeat count|number/i],
    ['move\nrepeat 3 {', /closing/i],
    ['if banana { move }', /condition/i],
    ['jump', /unknown command/i],
    ['move\n}', /extra/i],
    ['repeat 0 { move }', /1 to 99/i],
  ]) {
    const result = parseCode(bad);
    assert.equal(result.program, null, bad);
    assert.match(result.error, pattern);
  }
});

test('block tree helpers add/remove nodes and enforce limits', () => {
  const program = [];
  addNode(program, [], { type: 'repeat', times: 3, body: [] });
  addNode(program, [{ index: 0, branch: 'body' }], { type: 'move' });
  assert.equal(countNodes(program), 2);
  assert.equal(containerAt(program, [{ index: 0, branch: 'body' }])[0].type, 'move');
  removeAt(program, [{ index: 0, branch: 'body' }], 0);
  assert.equal(countNodes(program), 1);
});

test('save code round-trips progress, words, settings and detects tampering', () => {
  const storage = memoryStorage();
  const save = defaultSave();
  save.name = 'Dara_7';
  recordWordSeen(save, 'tov');
  recordWordAnswer(save, 'tov', true);
  recordWordAnswer(save, 'chhveng', false);
  recordLevelResult(save, 1, { stars: 3, blocks: 11, timeMs: 42000 });
  saveToStorage(storage, save);
  const loaded = loadSave(storage);
  assert.equal(loaded.name, 'Dara_7');
  assert.equal(loaded.progress[1].stars, 3);
  assert.equal(loaded.words.tov.correct, 1);

  const code = exportSaveCode(save);
  assert.ok(code.startsWith('WC1-'));
  const decoded = decodeSaveCode(code);
  assert.equal(decoded.error, null);
  assert.equal(decoded.save.name, 'Dara_7');
  assert.equal(decoded.save.progress[1].stars, 3);
  assert.equal(decoded.save.progress[1].bestBlocks, 11);
  assert.equal(decoded.save.words.chhveng.wrong, 1);
  assert.equal(decoded.save.playerId, save.playerId);

  const tampered = code.slice(0, -1) + (code.endsWith('a') ? 'b' : 'a');
  assert.equal(decodeSaveCode(tampered).save, null);
  assert.match(decodeSaveCode(tampered).error, /damaged/);
  assert.equal(decodeSaveCode('hello').save, null);
});

test('save helpers clamp names, unlock levels, and preserve best results', () => {
  assert.equal(sanitizeName('  Tola <3  '), 'Tola 3');
  assert.equal(sanitizeName('a'), '');
  assert.equal(sanitizeName('x'.repeat(30)).length, 16);
  const save = defaultSave();
  assert.equal(isLevelUnlocked(save, 1), true);
  assert.equal(isLevelUnlocked(save, 2), false);
  recordLevelResult(save, 1, { stars: 2, blocks: 14, timeMs: 50000 });
  assert.equal(isLevelUnlocked(save, 2), true);
  recordLevelResult(save, 1, { stars: 3, blocks: 12, timeMs: 40000 });
  assert.equal(save.progress[1].stars, 3);
  assert.equal(save.progress[1].bestBlocks, 12);
  assert.equal(save.progress[1].bestTimeMs, 40000);
  recordLevelResult(save, 1, { stars: 1, blocks: 20, timeMs: 99999 });
  assert.equal(save.progress[1].stars, 3);
  assert.equal(save.progress[1].bestBlocks, 12);
  assert.equal(totalStars(save), 3);
});

test('mastery states behave sensibly', () => {
  assert.equal(masteryState('tov'), 'locked');
  assert.equal(masteryState('tov', { tov: { seen: 1, correct: 0, wrong: 0 } }), 'seen');
  assert.equal(masteryState('tov', { tov: { seen: 1, correct: 1, wrong: 0 } }), 'mastered');
  assert.equal(masteryState('tov', { tov: { seen: 1, correct: 1, wrong: 1 } }), 'learned');
  assert.equal(masteryState('tov', { tov: { seen: 1, correct: 2, wrong: 1 } }), 'mastered');
  assert.equal(masteryState('tov', { tov: { seen: 1, correct: 0, wrong: 1 } }), 'review');
});

test('all cores helper works after collecting', async () => {
  const level = getLevel(1);
  const state = createRunState(parseLevel(level));
  assert.equal(allCoresCollected(state), false);
  state.cores.forEach((core) => { core.collected = true; });
  assert.equal(allCoresCollected(state), true);
});

test('every level has hints and a full-program fallback that scores 3 stars', async () => {
  assert.equal(LEVELS.length, 10);
  for (const level of LEVELS) {
    assert.ok(HINTS[level.id].length >= 2, `hints for level ${level.id}`);
    for (const hint of HINTS[level.id]) assert.ok(hint.title && hint.text);
    const { program, error } = parseCode(SOLUTIONS[level.id]);
    assert.equal(error, null, `solution for level ${level.id}`);
    const run = await play(level.id, program);
    assert.equal(run.status, 'won', `level ${level.id}: ${run.message}`);
    assert.equal(evaluateStars(run, level, countNodes(program)), 3);
    assert.ok(run.cores.every((core) => core.collected));
    assert.ok(run.gates.every((gate) => gate.solved), `level ${level.id} solution passes every gate`);
  }
});

async function play(levelId, program) {
  return runProgram(createRunState(parseLevel(getLevel(levelId))), program);
}

test('no two sectors share a solution', () => {
  const seen = new Set(Object.values(SOLUTIONS));
  assert.equal(seen.size, LEVELS.length);
});

test('the chapter keeps its pacing rules', () => {
  assert.equal(getLevel(1).gates.length, 0, 'the first win has no quiz');
  assert.ok(getLevel(1).par <= 3);
  const taught = new Set();
  for (const level of LEVELS) {
    const fresh = level.cores.filter((id) => !taught.has(id));
    assert.ok(fresh.length <= 2, `level ${level.id} adds at most two words`);
    assert.ok(level.gates.length <= 3, `level ${level.id} has at most three gates`);
    // A word gate may only ask about a word met in an earlier sector.
    for (const gate of level.gates.filter((item) => item.word)) {
      assert.ok(taught.has(gate.word), `level ${level.id} gate asks untaught word ${gate.word}`);
    }
    for (const id of fresh) {
      assert.equal(getWord(id).level, level.id, `${id} level matches where it is taught`);
      taught.add(id);
    }
  }
  assert.deepEqual([...taught].sort(), Object.keys(WORDS).sort());
  assert.deepEqual(getLevel(10).cores, MESSAGE.words);
});

test('starter programs are parsable puzzles, not finished answers', async () => {
  for (const [id, program] of Object.entries(START_PROGRAMS)) {
    const run = await play(Number(id), program);
    assert.notEqual(run.status, 'won', `starter ${id}`);
  }
});

test('Glitch Prime needs three hits, so firing once and walking on fails', async () => {
  const once = parseCode(`
    repeat 3 { move right move left }
    repeat 40 { if glitch_ahead { zap } if wall_ahead { right } else { move } }
  `).program;
  const run = await play(10, once);
  assert.equal(run.status, 'crashed');
  assert.match(run.message, /2 of 3 hits left/);
});

test('problem gates are valid and used exactly once', () => {
  const used = [];
  for (const level of LEVELS) {
    for (const gate of level.gates.filter((item) => item.problem)) {
      const problem = getMathProblem(gate.problem);
      used.push(problem.id);
      assert.equal(problem.level, level.id);
      assert.ok(SUBJECTS[problem.subject]);
      assert.equal(gate.type === 'math', problem.subject === 'math');
      assert.equal(new Set(problem.choices).size, 3);
      assert.ok(problem.choices.includes(problem.answer));
      assert.ok(problem.hint && problem.explanation);
      assert.equal(buildMathQuiz(problem, () => 0.37).options.length, 3);
    }
  }
  assert.deepEqual(used.sort(), Object.keys(MATH_PROBLEMS).sort());
});

test('addNode inserts at an index', () => {
  const program = [{ type: 'move' }, { type: 'zap' }];
  addNode(program, [], { type: 'left' }, 1);
  assert.deepEqual(program.map((node) => node.type), ['move', 'left', 'zap']);
});

test('stars unlock looks, and every look is reachable', () => {
  assert.deepEqual(newlyUnlocked(0, 3).map((skin) => skin.id), ['krama']);
  assert.equal(newlyUnlocked(3, 3).length, 0);
  assert.equal(nextSkin(LEVELS.length * 3), null);
  assert.equal(unlockedSkins(LEVELS.length * 3).length, SKINS.length);
});

test('a save from the five-sector campaign keeps words and name but not stars', () => {
  const storage = memoryStorage();
  const old = { v: 1, playerId: 'abcdef0123456789', name: 'Dara', progress: { 1: { completed: true, stars: 3, bestBlocks: 11 } }, words: { tov: { seen: 1, correct: 1, wrong: 0 } }, settings: {} };
  storage.setItem(SAVE_KEY, JSON.stringify(old));
  const loaded = loadSave(storage);
  assert.equal(loaded.name, 'Dara');
  assert.equal(loaded.words.tov.correct, 1);
  assert.deepEqual(loaded.progress, {});
  assert.equal(loaded.settings.speed, 1);
});

test('the chosen look survives a save code', () => {
  const save = defaultSave();
  save.skin = 'krama';
  assert.equal(decodeSaveCode(exportSaveCode(save)).save.skin, 'krama');
});
