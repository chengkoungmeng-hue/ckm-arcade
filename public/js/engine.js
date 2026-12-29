// Grid puzzle engine. Pure logic: no DOM, no timers, no storage.
import { getWord } from './words.js';

export const DIRECTIONS = [
  { dr: -1, dc: 0, name: 'N' },
  { dr: 0, dc: 1, name: 'E' },
  { dr: 1, dc: 0, name: 'S' },
  { dr: 0, dc: -1, name: 'W' },
];

export const LASER_RANGE = 3;
export const BOSS_HP = 3;
export const MAX_EXECUTED_STEPS = 1000;
export const MAX_LOOP_DEPTH = 6;

export function parseLevel(level) {
  const grid = level.map.map((row) => row.split(''));
  const rows = grid.length;
  const cols = grid[0].length;
  if (rows === 0 || cols === 0) throw new Error(`Level ${level.id} has an empty map`);
  for (const row of grid) {
    if (row.length !== cols) throw new Error(`Level ${level.id} has a ragged map`);
  }
  const walls = grid.map((row) => row.map((cell) => cell === '#'));
  const start = { r: -1, c: 0, dir: 1 };
  const exit = { r: -1, c: -1 };
  const cores = Array(level.cores.length).fill(null);
  const gates = Array(level.gates.length).fill(null);
  const glitches = [];
  const seenCells = new Set();
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const ch = grid[r][c];
      const key = `${r},${c}`;
      if (ch === 'S') {
        if (start.r >= 0) throw new Error(`Level ${level.id} has more than one S`);
        start.r = r;
        start.c = c;
      } else if (ch === 'E') {
        if (exit.r >= 0) throw new Error(`Level ${level.id} has more than one E`);
        exit.r = r;
        exit.c = c;
      } else if (/^[1-9]$/.test(ch)) {
        const index = Number(ch) - 1;
        const wordId = level.cores[index];
        if (!wordId) throw new Error(`Level ${level.id} core ${ch} has no word`);
        if (cores[index]) throw new Error(`Level ${level.id} has duplicate core ${ch}`);
        cores[index] = { r, c, wordId, collected: false };
      } else if (/^[a-z]$/.test(ch)) {
        const index = ch.charCodeAt(0) - 97;
        const gateDef = level.gates[index];
        if (!gateDef) throw new Error(`Level ${level.id} gate ${ch} has no definition`);
        if (gates[index]) throw new Error(`Level ${level.id} has duplicate gate ${ch}`);
        gates[index] = { ...gateDef, r, c, wordId: gateDef.word || null, solved: false };
      } else if (ch === 'X' || ch === 'B') {
        const hp = ch === 'B' ? BOSS_HP : 1;
        glitches.push({ r, c, alive: true, hp, maxHp: hp });
      } else if (ch !== '.' && ch !== '#') {
        throw new Error(`Level ${level.id} has unknown map symbol "${ch}" at ${r},${c}`);
      }
      if (ch !== '#' && ch !== '.') {
        if (seenCells.has(key)) throw new Error(`Level ${level.id} overlaps entities at ${key}`);
        seenCells.add(key);
      }
    }
  }
  if (start.r < 0) throw new Error(`Level ${level.id} has no start`);
  if (exit.r < 0) throw new Error(`Level ${level.id} has no exit`);
  if (cores.some((core) => core === null)) throw new Error(`Level ${level.id} is missing cores`);
  if (gates.some((gate) => gate === null)) throw new Error(`Level ${level.id} is missing gates`);
  return {
    id: level.id,
    rows,
    cols,
    walls,
    start,
    exit,
    cores,
    gates,
    glitches,
    map: level.map,
  };
}

export function createRunState(parsed, options = {}) {
  const solvedGates = new Set(options.preSolvedGates || []);
  return {
    levelId: parsed.id,
    rows: parsed.rows,
    cols: parsed.cols,
    walls: parsed.walls.map((row) => row.slice()),
    exit: { ...parsed.exit },
    bot: { r: parsed.start.r, c: parsed.start.c, dir: parsed.start.dir },
    cores: parsed.cores.map((core) => ({ ...core, collected: false })),
    gates: parsed.gates.map((gate, index) => ({ ...gate, solved: solvedGates.has(index) })),
    glitches: parsed.glitches.map((glitch) => ({ ...glitch, alive: true })),
    collected: [],
    status: 'ready',
    message: '',
    flaws: 0,
    steps: 0,
  };
}

export function inBounds(state, r, c) {
  return r >= 0 && c >= 0 && r < state.rows && c < state.cols;
}

export function isWall(state, r, c) {
  return !inBounds(state, r, c) || state.walls[r][c];
}

export function ahead(state, distance = 1) {
  const dir = DIRECTIONS[state.bot.dir];
  return { r: state.bot.r + dir.dr * distance, c: state.bot.c + dir.dc * distance };
}

export function gateAt(state, r, c) {
  return state.gates.find((gate) => gate.r === r && gate.c === c) || null;
}

export function coreAt(state, r, c) {
  return state.cores.find((core) => core.r === r && core.c === c && !core.collected) || null;
}

export function glitchAt(state, r, c) {
  return state.glitches.find((glitch) => glitch.r === r && glitch.c === c && glitch.alive) || null;
}

export function scanGlitch(state) {
  for (let distance = 1; distance <= LASER_RANGE; distance += 1) {
    const cell = ahead(state, distance);
    if (isWall(state, cell.r, cell.c)) return null;
    const glitch = glitchAt(state, cell.r, cell.c);
    if (glitch) return glitch;
  }
  return null;
}

export function evalCondition(state, cond) {
  if (cond === 'wall_ahead') {
    const cell = ahead(state, 1);
    return isWall(state, cell.r, cell.c);
  }
  if (cond === 'glitch_ahead') {
    return Boolean(scanGlitch(state));
  }
  throw new Error(`Unknown condition: ${cond}`);
}

export function allCoresCollected(state) {
  return state.cores.every((core) => core.collected);
}

function crash(state, message) {
  state.status = 'crashed';
  state.message = message;
  state.flaws += 1;
}

export function evaluateStars(state, level, programNodeCount) {
  if (state.status !== 'won') return 0;
  let stars = 1;
  if (programNodeCount <= level.par) stars += 1;
  if (state.flaws === 0) stars += 1;
  return stars;
}

// Execute a program. `hooks` may implement:
//   onCommand(node), onEvent(event) -> Promise, onGate(gate) -> Promise<{solved, mistakes, cancelled}>,
//   isCancelled() -> boolean
// All hooks are optional; unit tests run with none.
export async function runProgram(state, program, hooks = {}) {
  state.status = 'running';
  state.message = '';
  state.steps = 0;
  state.flaws = 0;
  let finished = false;
  let depth = 0;

  const event = async (payload) => {
    if (hooks.onEvent) await hooks.onEvent(payload);
  };

  const finishCrash = async (message) => {
    crash(state, message);
    finished = true;
    await event({ type: 'crash', message });
  };

  const doCommand = async (node) => {
    if (node.type === 'left') {
      state.bot.dir = (state.bot.dir + 3) % 4;
      await event({ type: 'turn', dir: state.bot.dir, direction: 'left' });
      return;
    }
    if (node.type === 'right') {
      state.bot.dir = (state.bot.dir + 1) % 4;
      await event({ type: 'turn', dir: state.bot.dir, direction: 'right' });
      return;
    }
    if (node.type === 'zap') {
      const target = scanGlitch(state);
      const from = { r: state.bot.r, c: state.bot.c, dir: state.bot.dir };
      if (target) {
        target.hp -= 1;
        if (target.hp <= 0) target.alive = false;
        await event({ type: 'zap', hit: true, destroyed: !target.alive, hp: target.hp, target: { r: target.r, c: target.c }, from });
      } else {
        await event({ type: 'zap', hit: false, from });
      }
      return;
    }
    if (node.type === 'move') {
      const from = { ...state.bot };
      const target = ahead(state, 1);
      if (isWall(state, target.r, target.c)) {
        await finishCrash(`CRASH at step ${state.steps}: BYTE hit a wall. Add a turn before this MOVE, or remove an extra MOVE.`);
        return;
      }
      const blocker = glitchAt(state, target.r, target.c);
      if (blocker) {
        await finishCrash(blocker.maxHp > 1
          ? `BLOCKED at step ${state.steps}: Glitch Prime still has ${blocker.hp} of ${blocker.maxHp} hits left. Keep using ZAP.`
          : `BLOCKED at step ${state.steps}: a Glitch is in the way. Face it and ZAP before moving in.`);
        return;
      }
      state.bot.r = target.r;
      state.bot.c = target.c;
      await event({ type: 'move', from, to: { r: target.r, c: target.c } });

      const gate = gateAt(state, target.r, target.c);
      if (gate && !gate.solved) {
        const answer = hooks.onGate ? await hooks.onGate(gate) : { solved: true, mistakes: 0 };
        if (answer && answer.cancelled) {
          state.status = 'stopped';
          state.message = 'Run stopped. Edit your program and run again.';
          finished = true;
          return;
        }
        if (answer && answer.mistakes) state.flaws += answer.mistakes;
        gate.solved = true;
        await event({ type: 'gate_open', gate });
      }

      const core = coreAt(state, target.r, target.c);
      if (core) {
        core.collected = true;
        state.collected.push(core.wordId);
        await event({ type: 'core', core, wordId: core.wordId });
      }

      if (state.bot.r === state.exit.r && state.bot.c === state.exit.c) {
        if (!allCoresCollected(state)) {
          await finishCrash(`EXIT LOCKED at step ${state.steps}: collect all Word Cores first.`);
          return;
        }
        state.status = 'won';
        state.message = 'Core rebooted. Sector clear.';
        finished = true;
        await event({ type: 'win' });
      }
    }
  };

  const execList = async (list) => {
    for (const node of list) {
      if (finished) return;
      if (hooks.isCancelled && hooks.isCancelled()) {
        state.status = 'stopped';
        state.message = 'Run stopped. Edit your program and run again.';
        finished = true;
        return;
      }
      if (state.steps >= MAX_EXECUTED_STEPS) {
        await finishCrash(`TOO MANY STEPS: BYTE ran more than ${MAX_EXECUTED_STEPS} commands. Check your loop count.`);
        return;
      }
      if (node.type === 'repeat') {
        depth += 1;
        if (depth > MAX_LOOP_DEPTH) {
          depth -= 1;
          await finishCrash('TOO MANY NESTED LOOPS: keep loops at 6 levels or fewer.');
          return;
        }
        for (let i = 0; i < node.times; i += 1) {
          await execList(node.body);
          if (finished) break;
        }
        depth -= 1;
      } else if (node.type === 'if') {
        const branch = evalCondition(state, node.cond) ? node.then : node.else;
        depth += 1;
        if (depth > MAX_LOOP_DEPTH) {
          depth -= 1;
          await finishCrash('TOO MANY NESTED IF BLOCKS: keep decisions 6 levels or fewer.');
          return;
        }
        await execList(branch);
        depth -= 1;
      } else {
        if (hooks.onCommand) hooks.onCommand(node);
        state.steps += 1;
        await doCommand(node);
      }
      if (finished) return;
    }
  };

  await execList(program);
  if (!finished && state.status === 'running') {
    state.status = 'incomplete';
    state.message = 'Program ended before BYTE reached the EXIT. Add more commands or raise the REPEAT count, then RUN again.';
    await event({ type: 'incomplete', message: state.message });
  }
  return state;
}

export function buildQuiz(level, gate, allWords, rng = Math.random) {
  const word = getWord(gate.wordId);
  const pool = allWords.filter((item) => item.id !== gate.wordId);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const distractors = pool.slice(0, 2);
  const options = gate.mode === 'en2km'
    ? [
        { wordId: word.id, label: word.km },
        ...distractors.map((item) => ({ wordId: item.id, label: item.km })),
      ]
    : [
        { wordId: word.id, label: word.en },
        ...distractors.map((item) => ({ wordId: item.id, label: item.en })),
      ];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return {
    wordId: word.id,
    mode: gate.mode,
    prompt: gate.mode === 'en2km' ? `Which word means "${word.en}"?` : `What does ${word.km} mean?`,
    options,
  };
}
