import { LEVELS, MESSAGE, getLevel, sectorNumber as pad, START_PROGRAMS } from './levels.js';
import { getWord, wordsUpToLevel, masteryState } from './words.js';
import { SUBJECTS, getMathProblem, buildMathQuiz } from './math.js';
import { SKINS, botSvg, getSkin, newlyUnlocked, nextSkin, unlockedSkins } from './skins.js';
import {
  DIRECTIONS,
  parseLevel,
  createRunState,
  runProgram,
  buildQuiz,
  evaluateStars,
  LASER_RANGE,
} from './engine.js';
import {
  parseCode,
  programToCode,
  cloneProgram,
  createNode,
  addNode,
  removeAt,
  containerAt,
  countNodes,
  CONDITION_LABELS,
  MAX_REPEAT,
} from './program.js';
import {
  loadSave,
  saveToStorage,
  defaultSave,
  recordWordSeen,
  recordWordAnswer,
  recordLevelResult,
  isLevelUnlocked,
  totalStars,
  completedCount,
  exportSaveCode,
  decodeSaveCode,
  sanitizeName,
  NAME_MAX,
  MAX_SPEED,
} from './save.js';
import { SoundKit } from './audio.js';
import { ic } from './icons.js';
import { HINTS, SOLUTIONS } from './hints.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const params = new URLSearchParams(window.location.search);
const devMode = params.get('dev') === '1';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Animation time: shortened by the speed button. Reading time uses sleep().
const pace = (ms) => sleep(ms / state.save.settings.speed);
const UNDO_LIMIT = 50;
const CLOSE_LABEL = `${ic.close}<span>CLOSE</span>`;

const CRASH_LINES = [
  'Ow! My nose. Good thing I am made of metal.',
  'Bonk. That was a wall, right?',
  'I did exactly what you said. That is the scary part.',
  'Again! We are getting closer, I can feel it.',
  'Nothing broken. Check the red block and try again.',
];
const SHORT_LINES = [
  'Is that all? I still have battery left!',
  'I stopped because the program stopped. Give me more!',
  'So close. What comes next?',
];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const formatTime = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = String(Math.floor(total / 60)).padStart(2, '0');
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const MASTERY_LABEL = {
  locked: 'NEW',
  seen: 'COLLECTED',
  review: 'REVIEW',
  learned: 'LEARNED',
  mastered: 'MASTERED',
};

const PALETTE_ITEMS = {
  move: { label: 'MOVE', km: 'ទៅ', icon: ic.arrow, iconClass: 'rot-up', title: 'Move forward one tile' },
  left: { label: 'LEFT', km: 'ឆ្វេង', icon: ic.arrow, iconClass: 'rot-left', title: 'Turn left' },
  right: { label: 'RIGHT', km: 'ស្តាំ', icon: ic.arrow, iconClass: '', title: 'Turn right' },
  zap: { label: 'ZAP', km: 'បាញ់', icon: ic.zap, iconClass: '', title: 'Zap the first Glitch up to 3 tiles ahead' },
  repeat: { label: 'REPEAT', icon: ic.repeat, iconClass: '', title: 'Repeat the commands inside a set number of times' },
  if_wall: { label: 'IF WALL AHEAD', icon: ic.branch, iconClass: '', title: 'IF a wall is directly ahead, run THEN; otherwise run ELSE' },
  if_glitch: { label: 'IF GLITCH AHEAD', icon: ic.branch, iconClass: '', title: 'IF a Glitch is in laser range, run THEN; otherwise run ELSE' },
};

const save = loadSave(window.localStorage);
const sound = new SoundKit(save.settings.sound);

const state = {
  save,
  levelId: 1,
  level: null,
  parsed: null,
  run: null,
  program: [],
  selectedPath: [],
  // Where the next command goes inside selectedPath; null means at the end.
  insertAt: null,
  history: [],
  future: [],
  heading: 0,
  mode: 'blocks',
  running: false,
  runToken: 0,
  cancelRequested: false,
  solvedGates: new Set(),
  gate: null,
  modal: null,
  hintIndex: 0,
  lastOutcome: null,
  levelStartedAt: null,
  elapsedMs: 0,
  nodeEls: new WeakMap(),
  activeNodeEl: null,
  boardEls: { bot: null, pointer: null, cores: [], gates: [], glitches: [], fxLayer: null, exit: null },
  corePopEl: null,
  toastTimer: null,
};

const dom = {};

function cacheDom() {
  const ids = [
    'brandMark', 'levelTabs', 'btnSave', 'btnSound', 'btnHelp', 'btnLooks',
    'talk', 'talkFace', 'talkText', 'btnNext', 'signalWords', 'signalProgress', 'btnSpeed', 'btnUndo', 'btnRedo',
    'sectorLabel', 'levelTitle', 'levelTagline', 'levelStory', 'levelMission', 'levelBriefing', 'conceptChip',
    'wordbankTitle', 'wordProgress', 'wordBank',
    'statusPill', 'statusDetail', 'stepCount', 'timeCount', 'board',
    'btnRun', 'btnResetRun', 'btnHint', 'btnModeBlocks', 'btnModeCode',
    'paletteWrap', 'palette', 'targetHint', 'treeWrap', 'programTree', 'treeRootLabel', 'btnClearProgram',
    'codeWrap', 'codeInput', 'codeError', 'btnApplyCode', 'nodeCount', 'parCount', 'nextStep',
    'toast', 'floatingTip', 'modalRoot',
  ];
  for (const id of ids) dom[id] = document.getElementById(id);
}

/* ---------- small helpers ---------- */

function toast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.add('is-on');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => dom.toast.classList.remove('is-on'), 2800);
}

function showTip(target) {
  const text = target?.dataset?.tip;
  const tip = dom.floatingTip;
  if (!text || !tip) return;
  tip.textContent = text;
  tip.classList.add('is-on');
  tip.setAttribute('aria-hidden', 'false');
  const rect = target.getBoundingClientRect();
  const tipRect = tip.getBoundingClientRect();
  let left = rect.left + rect.width / 2 - tipRect.width / 2;
  left = clamp(left, 10, Math.max(10, window.innerWidth - tipRect.width - 10));
  let top = rect.top - tipRect.height - 8;
  if (top < 8) top = rect.bottom + 8;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

function hideTip() {
  if (!dom.floatingTip) return;
  dom.floatingTip.classList.remove('is-on');
  dom.floatingTip.setAttribute('aria-hidden', 'true');
}

function setupTooltips() {
  document.addEventListener('mouseover', (event) => {
    const target = event.target.closest('[data-tip]');
    if (target) showTip(target);
  });
  document.addEventListener('mouseout', (event) => {
    const target = event.target.closest('[data-tip]');
    if (target && !target.contains(event.relatedTarget)) hideTip();
  });
  document.addEventListener('focusin', (event) => {
    const target = event.target.closest('[data-tip]');
    if (target) showTip(target);
  });
  document.addEventListener('focusout', (event) => {
    const target = event.target.closest('[data-tip]');
    if (target) hideTip();
  });
  document.addEventListener('pointerdown', hideTip, true);
  document.addEventListener('scroll', hideTip, true);
  window.addEventListener('resize', hideTip);
}

function setStatus(stateName, pillText, detail) {
  dom.statusPill.dataset.state = stateName;
  dom.statusPill.textContent = pillText;
  if (detail !== undefined) dom.statusDetail.textContent = detail;
  updateNextStep();
}

function updateNextStep() {
  if (!dom.nextStep) return;
  let html = '';
  if (state.running) {
    html = '<strong>BYTE is running.</strong> Watch each command light up.';
  } else if (state.lastOutcome === 'won') {
    html = state.levelId < LEVELS.length
      ? '<strong>Sector clear.</strong> Press <strong>NEXT SECTOR</strong>, or run again for 3 stars.'
      : '<strong>Chapter clear.</strong> Pick any sector at the top to earn more stars.';
  } else if (state.lastOutcome === 'crashed') {
    html = '<strong>BYTE stopped.</strong> Fix the program, then press RUN again. Press <strong>HINT</strong> for the next step.';
  } else if (state.lastOutcome === 'incomplete') {
    html = '<strong>Program ended too early.</strong> Add more commands or raise REPEAT, then RUN again. Press <strong>HINT</strong> for the next step.';
  } else if (state.lastOutcome === 'stopped') {
    html = '<strong>Run stopped.</strong> Edit the program, then press RUN again.';
  } else if (countNodes(state.program) === 0) {
    html = '<strong>Start here:</strong> tap a command to add it. Stuck? Press <strong>HINT</strong>.';
  } else {
    html = '<strong>Ready to test?</strong> Press <strong>RUN</strong>. Tap a block to add the next command right after it.';
  }
  dom.nextStep.innerHTML = html;
  // Still reachable after the result window is closed.
  dom.btnNext.hidden = state.lastOutcome !== 'won' || state.levelId >= LEVELS.length;
  updateCoach();
}

// First-play guidance on the real buttons instead of a page of instructions.
function updateCoach() {
  const first = !state.save.progress[1]?.completed && state.levelId === 1 && !state.running && state.lastOutcome !== 'won';
  const enough = countNodes(state.program) >= state.level.par;
  $('[data-add="move"]', dom.palette)?.classList.toggle('is-coach', first && !enough);
  dom.btnRun.classList.toggle('is-coach', first && enough);
}

function say(text, mood = 'calm') {
  dom.talkText.textContent = text;
  dom.talk.dataset.mood = mood;
}

function updateTimerDisplay() {
  const elapsed = state.levelStartedAt ? Date.now() - state.levelStartedAt : state.elapsedMs;
  dom.timeCount.textContent = formatTime(elapsed);
}

function speakWord(wordId) {
  const word = getWord(wordId);
  sound.play('click');
  if (!('speechSynthesis' in window)) {
    toast('Speech is not available in this browser. Read the Khmer word on the card.');
    return;
  }
  const synth = window.speechSynthesis;
  const voices = synth.getVoices ? synth.getVoices() : [];
  const kmVoice = voices.find((voice) => String(voice.lang || '').toLowerCase().startsWith('km'));
  if (!kmVoice) {
    toast('No Khmer voice is installed in this browser. Read the Khmer word on the card, or ask a Khmer speaker.');
    return;
  }
  try {
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(word.km);
    utterance.voice = kmVoice;
    utterance.lang = 'km-KH';
    utterance.rate = 0.78;
    synth.speak(utterance);
  } catch {
    toast('Could not play Khmer audio. Read the Khmer word on the card.');
  }
}

/* ---------- level selection ---------- */

function pickInitialLevel() {
  const requested = Number(params.get('level'));
  if (requested && LEVELS.some((level) => level.id === requested)) {
    if (devMode || isLevelUnlocked(state.save, requested)) return requested;
  }
  for (const level of LEVELS) {
    if (!state.save.progress[level.id]?.completed) return level.id;
  }
  return LEVELS[LEVELS.length - 1].id;
}

function selectLevel(levelId, options = {}) {
  if (state.running) {
    toast('Stop the run before switching sectors.');
    return;
  }
  const level = getLevel(levelId);
  if (!devMode && !isLevelUnlocked(state.save, levelId)) {
    toast(`Clear Sector ${pad(levelId - 1)} to unlock this sector.`);
    sound.play('wrong');
    return;
  }
  state.levelId = levelId;
  state.level = level;
  state.parsed = parseLevel(level);
  state.program = cloneProgram(START_PROGRAMS[levelId] || []);
  state.selectedPath = [];
  state.insertAt = null;
  state.history = [];
  state.future = [];
  state.mode = state.save.settings.codeMode ? 'code' : 'blocks';
  state.solvedGates = new Set();
  state.levelStartedAt = null;
  state.elapsedMs = 0;
  state.cancelRequested = false;
  state.gate = null;
  state.hintIndex = 0;
  state.lastOutcome = null;
  state.runToken += 1;
  state.run = createRunState(state.parsed);
  state.activeNodeEl = null;
  dom.stepCount.textContent = '0';
  hideTip();
  removeCorePop();
  dom.codeInput.value = programToCode(state.program);
  dom.codeError.textContent = '';
  dom.board.classList.remove('is-shaking', 'is-won');
  if (!options.keepModal) closeModal(true);
  renderAll();
  say(level.talk);
  setStatus('ready', 'READY', 'Build a program, then press RUN.');
  updateTimerDisplay();
}

function renderAll() {
  renderTopbar();
  renderMission();
  renderSignal();
  renderWordBank();
  renderBoard();
  renderPalette();
  applyModeVisibility();
  renderProgram();
  updateProgramMeta();
  updateControls();
  updateNextStep();
}

/* ---------- top bar ---------- */

function renderTopbar() {
  dom.levelTabs.innerHTML = '';
  for (const level of LEVELS) {
    const unlocked = devMode || isLevelUnlocked(state.save, level.id);
    const progress = state.save.progress[level.id];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'level-tab';
    if (level.id === state.levelId) button.classList.add('is-active');
    if (!unlocked) button.classList.add('is-locked');
    button.dataset.level = String(level.id);
    button.dataset.tip = unlocked
      ? `Sector ${pad(level.id)}: ${level.title} — ${level.tagline}`
      : `Locked. Clear Sector ${pad(level.id - 1)} to unlock ${level.title}.`;
    button.setAttribute('aria-current', level.id === state.levelId ? 'true' : 'false');
    button.setAttribute('aria-label', `Sector ${level.id}: ${level.title}${unlocked ? '' : ' (locked)'}`);
    const stars = progress?.stars || 0;
    const starsHtml = [0, 1, 2].map((index) => `<span class="icon ${index < stars ? 'on' : ''}">${ic.star}</span>`).join('');
    const sub = unlocked
      ? `${level.concept}<span class="tab-stars" aria-hidden="true">${starsHtml}</span>`
      : `LOCKED`;
    button.innerHTML = `<span class="tab-num">${unlocked ? pad(level.id) : ic.lock}</span><span class="tab-text"><span class="tab-title">${level.title}</span><span class="tab-sub">${sub}</span></span>`;
    if (state.running) button.disabled = true;
    dom.levelTabs.appendChild(button);
  }
  const activeTab = $('.level-tab.is-active', dom.levelTabs);
  if (activeTab) {
    const wrapRect = dom.levelTabs.getBoundingClientRect();
    const tabRect = activeTab.getBoundingClientRect();
    if (tabRect.left < wrapRect.left) dom.levelTabs.scrollLeft -= wrapRect.left - tabRect.left + 8;
    else if (tabRect.right > wrapRect.right) dom.levelTabs.scrollLeft += tabRect.right - wrapRect.right + 8;
  }
  dom.btnSave.innerHTML = `${ic.save}<span>SAVE CODE</span>`;
  dom.btnSave.disabled = state.running;
  dom.btnSave.dataset.tip = 'Save Code: copy or load progress, set a coder name, and open the Hall of Coders.';
  dom.btnSave.setAttribute('aria-label', 'Save code and options');
  dom.talkFace.innerHTML = botSvg(state.save.skin);
  dom.btnLooks.innerHTML = `${botSvg(state.save.skin)}<span>${totalStars(state.save)} STARS</span>`;
  dom.btnLooks.disabled = state.running;
  dom.btnLooks.dataset.tip = 'Change how BYTE looks. Stars unlock new looks.';
  dom.btnLooks.setAttribute('aria-label', `BYTE's looks. ${totalStars(state.save)} stars collected.`);
  dom.btnSound.innerHTML = state.save.settings.sound
    ? `${ic.soundOn}<span>SOUND ON</span>`
    : `${ic.soundOff}<span>SOUND OFF</span>`;
  dom.btnSound.dataset.tip = state.save.settings.sound
    ? 'Sound is on. Click to mute the game sounds.'
    : 'Sound is off. Click to turn game sounds on.';
  dom.btnSound.setAttribute('aria-label', state.save.settings.sound ? 'Turn sound off' : 'Turn sound on');
  dom.btnSound.setAttribute('aria-pressed', state.save.settings.sound ? 'true' : 'false');
}

/* ---------- mission + word bank ---------- */

function renderMission() {
  const level = state.level;
  dom.sectorLabel.textContent = `SECTOR ${pad(level.id)} / ${pad(LEVELS.length)}`;
  dom.levelTitle.textContent = level.title;
  dom.levelTagline.textContent = level.tagline;
  dom.levelStory.textContent = level.story;
  dom.levelMission.textContent = level.mission;
  dom.levelBriefing.innerHTML = '';
  for (const item of level.briefing) {
    const li = document.createElement('li');
    li.textContent = item;
    dom.levelBriefing.appendChild(li);
  }
  dom.conceptChip.textContent = `CODE IDEA // ${level.concept}`;
}

// A message word appears once BYTE has collected it in any sector.
function messageWordsFound() {
  return MESSAGE.words.filter((id) => (state.save.words[id]?.seen || 0) > 0);
}

function renderSignal() {
  const found = messageWordsFound();
  dom.signalProgress.textContent = `${found.length}/${MESSAGE.words.length} WORDS`;
  dom.signalWords.innerHTML = MESSAGE.words.map((id) => {
    const word = getWord(id);
    return found.includes(id)
      ? `<span class="signal-word is-found"><b class="khmer" lang="km">${word.km}</b><i>${word.en}</i></span>`
      : '<span class="signal-word"><b>?</b><i>no signal</i></span>';
  }).join('');
}

function levelWordIds(level) {
  const ids = [];
  const gateWords = level.gates.map((gate) => gate.word).filter(Boolean);
  for (const id of [...level.cores, ...level.reviewWords, ...gateWords]) {
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

function renderWordBank() {
  const level = state.level;
  const ids = levelWordIds(level);
  let mastered = 0;
  dom.wordBank.innerHTML = '';
  dom.wordProgress.textContent = `${ids.length} WORDS · 0/${ids.length} MASTERED`;
  for (const id of ids) {
    const word = getWord(id);
    const mastery = masteryState(id, state.save.words);
    if (mastery === 'mastered') mastered += 1;
    const card = document.createElement('div');
    card.className = `word-card mastery-${mastery}`;
    card.dataset.word = id;
    card.dataset.tip = `${word.example.km} = ${word.example.en}. Click to hear the Khmer word.`;
    card.innerHTML = `<div class="word-main"><span class="word-km khmer" lang="km">${word.km}</span><div class="word-meta"><span class="word-en">${word.en}</span></div></div><div class="word-side"><span class="mastery-badge ${mastery}">${MASTERY_LABEL[mastery]}</span><button type="button" class="word-audio" data-speak="${word.id}" data-tip="Hear the Khmer word for &quot;${word.en}&quot;. Uses your browser's Khmer voice if installed." aria-label="Hear the Khmer word for ${word.en}">${ic.speaker}</button></div>`;
    dom.wordBank.appendChild(card);
  }
  dom.wordProgress.textContent = `${ids.length} WORDS · ${mastered}/${ids.length} MASTERED`;
}

/* ---------- board rendering and live updates ---------- */

function setEntityBox(el, r, c, cols, rows) {
  el.style.left = `${(c / cols) * 100}%`;
  el.style.top = `${(r / rows) * 100}%`;
  el.style.width = `${100 / cols}%`;
  el.style.height = `${100 / rows}%`;
}

function dirToDegrees(dir) {
  if (dir === 0) return -90;
  if (dir === 2) return 90;
  if (dir === 3) return 180;
  return 0;
}

function renderBoard() {
  const { rows, cols, walls } = state.parsed;
  const run = state.run;
  const board = dom.board;
  board.innerHTML = '';
  board.style.setProperty('--cols', String(cols));
  board.style.setProperty('--rows', String(rows));
  board.dataset.level = String(state.levelId);

  const fragment = document.createDocumentFragment();
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const tile = document.createElement('div');
      tile.className = `tile ${walls[r][c] ? 'wall' : 'floor'}${!walls[r][c] && (r + c) % 2 === 1 ? ' alt' : ''}`;
      fragment.appendChild(tile);
    }
  }
  board.appendChild(fragment);

  const boardEls = {
    bot: null,
    pointer: null,
    cores: [],
    gates: [],
    glitches: [],
    fxLayer: null,
    exit: null,
  };

  const exitEl = document.createElement('div');
  exitEl.className = 'entity exit';
  exitEl.innerHTML = ic.exit;
  setEntityBox(exitEl, state.parsed.exit.r, state.parsed.exit.c, cols, rows);
  board.appendChild(exitEl);
  boardEls.exit = exitEl;

  run.cores.forEach((core) => {
    const el = document.createElement('div');
    el.className = `entity core${core.collected ? ' is-collected' : ''}`;
    el.dataset.word = core.wordId;
    el.dataset.r = String(core.r);
    el.dataset.c = String(core.c);
    el.innerHTML = ic.core;
    setEntityBox(el, core.r, core.c, cols, rows);
    board.appendChild(el);
    boardEls.cores.push(el);
  });

  run.gates.forEach((gate) => {
    const el = document.createElement('div');
    const isMath = Boolean(gate.problem);
    el.className = `entity gate${isMath ? ` is-${gate.type}` : ''}${gate.solved ? ' is-open' : ''}`;
    el.dataset.r = String(gate.r);
    el.dataset.c = String(gate.c);
    el.innerHTML = gate.type === 'math' ? ic.mathGate : gate.type === 'read' ? ic.readGate : ic.gate;
    setEntityBox(el, gate.r, gate.c, cols, rows);
    board.appendChild(el);
    boardEls.gates.push(el);
  });

  run.glitches.forEach((glitch) => {
    const el = document.createElement('div');
    el.className = `entity glitch${glitch.alive ? '' : ' is-dead'}`;
    el.dataset.r = String(glitch.r);
    el.dataset.c = String(glitch.c);
    el.innerHTML = ic.glitch;
    if (glitch.maxHp > 1) {
      el.classList.add('is-boss');
      el.insertAdjacentHTML('beforeend', `<span class="boss-hp">${'<i></i>'.repeat(glitch.maxHp)}</span>`);
    }
    setEntityBox(el, glitch.r, glitch.c, cols, rows);
    board.appendChild(el);
    boardEls.glitches.push(el);
  });

  const bot = document.createElement('div');
  bot.className = 'entity bot';
  const botInner = document.createElement('div');
  botInner.className = 'bot-inner';
  botInner.innerHTML = botSvg(state.save.skin);
  // The face stays upright; only the pointer turns.
  const pointer = document.createElement('div');
  pointer.className = 'bot-pointer';
  pointer.innerHTML = '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M51 21l9 9-9 9z" fill="#ffb347"/></svg>';
  state.heading = dirToDegrees(run.bot.dir);
  pointer.style.transform = `rotate(${state.heading}deg)`;
  bot.append(botInner, pointer);
  setEntityBox(bot, run.bot.r, run.bot.c, cols, rows);
  board.appendChild(bot);
  boardEls.bot = bot;
  boardEls.pointer = pointer;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'fx-layer');
  svg.setAttribute('viewBox', `0 0 ${cols} ${rows}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  board.appendChild(svg);
  boardEls.fxLayer = svg;

  state.boardEls = boardEls;
}

function positionBot(r, c) {
  const bot = state.boardEls.bot;
  if (!bot) return;
  const { rows, cols } = state.parsed;
  setEntityBox(bot, r, c, cols, rows);
}

// The angle accumulates so a LEFT always animates to the left. Mapping each
// direction to a fixed angle made north-to-west spin 270 degrees clockwise.
function rotateBot(direction) {
  state.heading += direction === 'left' ? -90 : 90;
  if (state.boardEls.pointer) state.boardEls.pointer.style.transform = `rotate(${state.heading}deg)`;
}

function drawBeam(from, target, hit) {
  const layer = state.boardEls.fxLayer;
  if (!layer) return;
  const { cols, rows, walls } = state.parsed;
  const dir = DIRECTIONS[from.dir];
  let distance = LASER_RANGE;
  if (hit && target) {
    distance = Math.abs(target.r - from.r) + Math.abs(target.c - from.c);
  } else {
    for (let step = 1; step <= LASER_RANGE; step += 1) {
      const r = from.r + dir.dr * step;
      const c = from.c + dir.dc * step;
      if (r < 0 || c < 0 || r >= rows || c >= cols || walls[r][c]) {
        distance = Math.max(0.2, step - 1);
        break;
      }
    }
  }
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  const x1 = from.c + 0.5;
  const y1 = from.r + 0.5;
  line.setAttribute('x1', String(x1));
  line.setAttribute('y1', String(y1));
  line.setAttribute('x2', String(x1 + dir.dc * distance));
  line.setAttribute('y2', String(y1 + dir.dr * distance));
  line.setAttribute('class', 'beam');
  layer.appendChild(line);
  setTimeout(() => line.remove(), 480);
}

function burst() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const frame = $('.board-frame');
  for (let i = 0; i < 28; i += 1) {
    const bit = document.createElement('i');
    bit.className = `burst burst-${i % 4}`;
    const angle = (i / 28) * Math.PI * 2;
    const reach = 90 + Math.random() * 150;
    bit.style.setProperty('--dx', `${Math.cos(angle) * reach}px`);
    bit.style.setProperty('--dy', `${Math.sin(angle) * reach}px`);
    frame.appendChild(bit);
    setTimeout(() => bit.remove(), 1000);
  }
}

function showCorePop(wordId) {
  removeCorePop();
  const word = getWord(wordId);
  const pop = document.createElement('div');
  pop.className = 'core-pop';
  pop.innerHTML = `<span class="cp-km khmer" lang="km">${word.km}</span><span class="cp-en">${word.en}</span>`;
  const frame = $('.board-frame');
  frame.appendChild(pop);
  state.corePopEl = pop;
}

function removeCorePop() {
  if (state.corePopEl) {
    state.corePopEl.remove();
    state.corePopEl = null;
  }
}

/* ---------- word bank events ---------- */

function onWordBankActivate(event) {
  const target = event.target.closest('[data-speak], .word-card');
  if (!target) return;
  const wordId = target.dataset.speak || target.closest('.word-card')?.dataset.word;
  if (wordId) speakWord(wordId);
}

/* ---------- palette and program tree ---------- */

function renderPalette() {
  dom.palette.innerHTML = '';
  for (const command of state.level.commands) {
    const meta = PALETTE_ITEMS[command];
    if (!meta) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pal-btn';
    button.dataset.add = command;
    button.dataset.tip = meta.title;
    button.setAttribute('aria-label', `${meta.label}${meta.km ? ` (${meta.km})` : ''}: ${meta.title}`);
    button.innerHTML = `<span class="pal-ico ${meta.iconClass}">${meta.icon}</span><span>${meta.label}</span>${state.level.newCommands.includes(command) && !state.save.progress[state.levelId]?.completed ? '<span class="pal-new">NEW</span>' : ''}${meta.km ? `<span class="pal-km khmer" lang="km">${meta.km}</span>` : ''}`;
    if (state.running) button.disabled = true;
    dom.palette.appendChild(button);
  }
}

function pathKey(path) {
  if (!path.length) return 'root';
  return path.map((step) => `${step.index}:${step.branch}`).join('/');
}

function parsePathKey(key) {
  if (!key || key === 'root') return [];
  return key.split('/').map((piece) => {
    const [index, branch] = piece.split(':');
    return { index: Number(index), branch };
  });
}

function samePath(a, b) {
  return pathKey(a) === pathKey(b);
}

function containerLabel(path) {
  if (!path.length) return 'MAIN PROGRAM';
  const parts = ['MAIN'];
  let container = state.program;
  for (const step of path) {
    const node = container[step.index];
    if (!node) return pathKey(path);
    if (node.type === 'repeat') {
      parts.push(`REPEAT × ${node.times}`);
      parts.push('LOOP BODY');
    } else if (node.type === 'if') {
      parts.push(`IF ${CONDITION_LABELS[node.cond]}`);
      parts.push(step.branch === 'then' ? 'THEN' : 'ELSE');
    }
    container = node[step.branch];
  }
  return parts.join(' › ');
}

function labelForNode(node) {
  if (node.type === 'move') return 'MOVE';
  if (node.type === 'left') return 'LEFT';
  if (node.type === 'right') return 'RIGHT';
  if (node.type === 'zap') return 'ZAP';
  return node.type.toUpperCase();
}

function commandIcon(node) {
  if (node.type === 'move') return `<span class="block-icon rot-up">${ic.arrow}</span>`;
  if (node.type === 'left') return `<span class="block-icon rot-left">${ic.arrow}</span>`;
  if (node.type === 'right') return `<span class="block-icon">${ic.arrow}</span>`;
  if (node.type === 'zap') return `<span class="block-icon">${ic.zap}</span>`;
  return '';
}

function commandKhmer(node) {
  if (node.type === 'move') return 'ទៅ';
  if (node.type === 'left') return 'ឆ្វេង';
  if (node.type === 'right') return 'ស្តាំ';
  if (node.type === 'zap') return 'បាញ់';
  return null;
}

function appendNodes(parentEl, list, path) {
  const cursorHere = state.insertAt !== null && samePath(state.selectedPath, path);
  list.forEach((node, index) => {
    if (cursorHere && index === state.insertAt) {
      const cursor = document.createElement('div');
      cursor.className = 'insert-cursor';
      cursor.textContent = 'NEXT COMMAND GOES HERE';
      parentEl.appendChild(cursor);
    }
    parentEl.appendChild(buildNodeEl(node, path, index));
  });
}

function buildNodeEl(node, parentPath, index) {
  const containerKey = pathKey(parentPath);
  const removeButton = `<button type="button" class="block-remove" data-action="remove" data-container="${containerKey}" data-index="${index}" data-tip="Remove this block from the program." aria-label="Remove this command">${ic.close}</button>`;

  if (node.type === 'repeat') {
    const card = document.createElement('div');
    card.className = 'block-card block-repeat';
    const head = document.createElement('div');
    head.className = 'block-row block-head';
    head.dataset.container = containerKey;
    head.dataset.index = String(index);
    head.innerHTML = `<span class="block-icon">${ic.repeat}</span><span class="block-name">REPEAT</span><span class="times-control"><button type="button" data-action="times-dec" data-container="${containerKey}" data-index="${index}" data-tip="Repeat one fewer time." aria-label="Decrease repeat count">${ic.minus}</button><input class="times-input" type="number" min="1" max="${MAX_REPEAT}" value="${node.times}" data-action="times-set" data-container="${containerKey}" data-index="${index}" aria-label="Repeat count" data-tip="Type how many times this loop repeats (1 to 99)."><button type="button" data-action="times-inc" data-container="${containerKey}" data-index="${index}" data-tip="Repeat one more time." aria-label="Increase repeat count">${ic.plus}</button></span>${removeButton}`;
    state.nodeEls.set(node, head);
    card.appendChild(head);

    const bodyPath = [...parentPath, { index, branch: 'body' }];
    const body = document.createElement('div');
    body.className = `container${samePath(state.selectedPath, bodyPath) ? ' is-target' : ''}`;
    body.dataset.path = pathKey(bodyPath);
    const tag = document.createElement('div');
    tag.className = 'container-tag';
    tag.textContent = 'LOOP BODY · click to add here';
    tag.dataset.tip = 'Click this box to send new commands inside the loop.';
    body.appendChild(tag);
    if (node.body.length === 0) {
      const hint = document.createElement('div');
      hint.className = 'empty-hint';
      hint.textContent = 'Empty loop. Add commands for BYTE to repeat.';
      body.appendChild(hint);
    } else {
      appendNodes(body, node.body, bodyPath);
    }
    card.appendChild(body);
    return card;
  }

  if (node.type === 'if') {
    const card = document.createElement('div');
    card.className = 'block-card block-if';
    const head = document.createElement('div');
    head.className = 'block-row block-head';
    head.dataset.container = containerKey;
    head.dataset.index = String(index);
    head.innerHTML = `<span class="block-icon">${ic.branch}</span><span class="block-name">IF ${CONDITION_LABELS[node.cond]}</span>${removeButton}`;
    state.nodeEls.set(node, head);
    card.appendChild(head);

    const branches = document.createElement('div');
    branches.className = 'branches';
    for (const [branch, label] of [['then', 'THEN'], ['else', 'ELSE']]) {
      const branchWrap = document.createElement('div');
      branchWrap.className = 'branch';
      const branchPath = [...parentPath, { index, branch }];
      const sub = document.createElement('div');
      sub.className = `container${samePath(state.selectedPath, branchPath) ? ' is-target' : ''}`;
      sub.dataset.path = pathKey(branchPath);
      const tag = document.createElement('div');
      tag.className = 'container-tag';
      tag.textContent = `${label} · click to add here`;
      tag.dataset.tip = `Click to send new commands into the ${label} branch.`;
      sub.appendChild(tag);
      const list = node[branch];
      if (list.length === 0) {
        const hint = document.createElement('div');
        hint.className = 'empty-hint';
        hint.textContent = 'Nothing here yet.';
        sub.appendChild(hint);
      } else {
        appendNodes(sub, list, branchPath);
      }
      branchWrap.appendChild(sub);
      branches.appendChild(branchWrap);
    }
    card.appendChild(branches);
    return card;
  }

  const row = document.createElement('div');
  row.className = `block-row block-${node.type}`;
  row.dataset.container = containerKey;
  row.dataset.index = String(index);
  const khmer = commandKhmer(node);
  row.innerHTML = `${commandIcon(node)}<span class="block-name">${labelForNode(node)}</span>${khmer ? `<span class="block-km khmer" lang="km">${khmer}</span>` : ''}${removeButton}`;
  state.nodeEls.set(node, row);
  return row;
}

function renderProgram() {
  if (state.mode === 'code') {
    dom.codeInput.value = programToCode(state.program);
    return;
  }
  const tree = dom.programTree;
  tree.innerHTML = '';
  tree.dataset.path = 'root';
  state.nodeEls = new WeakMap();
  state.activeNodeEl = null;
  tree.classList.toggle('is-target', state.selectedPath.length === 0);
  dom.treeRootLabel.classList.toggle('is-target', state.selectedPath.length === 0);
  if (state.program.length === 0) {
    const hint = document.createElement('div');
    hint.className = 'empty-hint';
    hint.textContent = 'Tap a command above to start.';
    tree.appendChild(hint);
  } else {
    appendNodes(tree, state.program, []);
  }
  updateTargetHint();
}

function updateTargetHint() {
  const inside = state.selectedPath.length > 0;
  dom.targetHint.innerHTML = `<span>Adding to: <strong>${containerLabel(state.selectedPath)}</strong></span>${inside ? '<button type="button" class="exit-loop" data-exit>EXIT LOOP</button>' : ''}`;
}

function selectContainer(path) {
  if (state.running) {
    toast('Stop the run before editing the program.');
    return;
  }
  state.selectedPath = path;
  if (state.insertAt !== null) {
    state.insertAt = null;
    renderProgram();
  }
  dom.programTree.classList.toggle('is-target', path.length === 0);
  dom.treeRootLabel.classList.toggle('is-target', path.length === 0);
  $$('.container', dom.programTree).forEach((el) => {
    el.classList.toggle('is-target', el.dataset.path === pathKey(path));
  });
  updateTargetHint();
  sound.play('click');
}

function updateHistoryButtons() {
  dom.btnUndo.disabled = state.running || !state.history.length;
  dom.btnRedo.disabled = state.running || !state.future.length;
}

function updateProgramMeta() {
  updateHistoryButtons();
  const count = countNodes(state.program);
  dom.nodeCount.textContent = `${count} block${count === 1 ? '' : 's'}`;
  if (state.level) dom.parCount.textContent = `PAR ${state.level.par}`;
}

function pushHistory(snapshot = cloneProgram(state.program)) {
  state.future = [];
  state.history.push(snapshot);
  if (state.history.length > UNDO_LIMIT) state.history.shift();
}

function restoreEdit(redo = false) {
  const from = redo ? state.future : state.history;
  const to = redo ? state.history : state.future;
  if (state.running || !from.length) return;
  to.push(cloneProgram(state.program));
  state.program = from.pop();
  state.selectedPath = [];
  state.insertAt = null;
  state.lastOutcome = null;
  sound.play('click');
  renderProgram();
  updateProgramMeta();
  updateControls();
  updateNextStep();
}

function handleAdd(add) {
  if (state.running) {
    toast('Stop the run before editing the program.');
    return;
  }
  let node;
  if (add === 'repeat') node = createNode('repeat', { times: 3 });
  else if (add === 'if_wall') node = createNode('if', { cond: 'wall_ahead' });
  else if (add === 'if_glitch') node = createNode('if', { cond: 'glitch_ahead' });
  else node = createNode(add);
  const basePath = state.selectedPath.slice();
  try {
    const before = cloneProgram(state.program);
    addNode(state.program, basePath, node, state.insertAt);
    pushHistory(before);
  } catch (error) {
    toast(error.message);
    sound.play('wrong');
    return;
  }
  const newIndex = state.insertAt ?? containerAt(state.program, basePath).length - 1;
  state.insertAt = state.insertAt === null || node.type === 'repeat' || node.type === 'if' ? null : state.insertAt + 1;
  if (node.type === 'repeat') state.selectedPath = [...basePath, { index: newIndex, branch: 'body' }];
  else if (node.type === 'if') state.selectedPath = [...basePath, { index: newIndex, branch: 'then' }];
  state.lastOutcome = null;
  sound.play('click');
  renderProgram();
  updateProgramMeta();
  updateNextStep();
}

function handleTreeClick(event) {
  const actionButton = event.target.closest('[data-action]');
  if (actionButton) {
    if (actionButton.tagName === 'INPUT') return;
    if (state.running) {
      toast('Stop the run before editing the program.');
      return;
    }
    const action = actionButton.dataset.action;
    if (action === 'remove' || action === 'times-inc' || action === 'times-dec') {
      const path = parsePathKey(actionButton.dataset.container);
      const index = Number(actionButton.dataset.index);
      if (action === 'remove') {
        const before = cloneProgram(state.program);
        try {
          removeAt(state.program, path, index);
        } catch {
          return;
        }
        pushHistory(before);
        // The next command takes the removed block's place.
        state.selectedPath = path;
        state.insertAt = index < containerAt(state.program, path).length ? index : null;
      } else {
        const node = containerAt(state.program, path)[index];
        if (!node || node.type !== 'repeat') return;
        pushHistory();
        node.times = clamp(node.times + (action === 'times-inc' ? 1 : -1), 1, MAX_REPEAT);
      }
      state.lastOutcome = null;
      sound.play('click');
      renderProgram();
      updateProgramMeta();
      updateNextStep();
    }
    return;
  }
  if (event.target.closest('input')) return;
  const row = event.target.closest('.block-row');
  if (row) {
    if (state.running) return;
    const path = parsePathKey(row.dataset.container);
    const next = Number(row.dataset.index) + 1;
    state.selectedPath = path;
    state.insertAt = next < containerAt(state.program, path).length ? next : null;
    sound.play('click');
    renderProgram();
    return;
  }
  const container = event.target.closest('.container, .program-tree');
  if (!container) return;
  const key = container.dataset.path || container.dataset.container || 'root';
  if (container === dom.programTree) selectContainer([]);
  else selectContainer(parsePathKey(key));
}

function handleTreeChange(event) {
  const input = event.target.closest('.times-input');
  if (!input) return;
  if (state.running) {
    renderProgram();
    return;
  }
  const path = parsePathKey(input.dataset.container);
  const index = Number(input.dataset.index);
  let node;
  try {
    node = containerAt(state.program, path)[index];
  } catch {
    return;
  }
  if (!node || node.type !== 'repeat') return;
  let value = Number.parseInt(input.value, 10);
  if (!Number.isFinite(value)) value = node.times;
  value = clamp(value, 1, MAX_REPEAT);
  if (value !== node.times) pushHistory();
  node.times = value;
  input.value = String(value);
  state.lastOutcome = null;
  updateProgramMeta();
  updateTargetHint();
  updateNextStep();
  sound.play('click');
}

function clearProgram() {
  if (state.running) {
    toast('Stop the run before clearing the program.');
    return;
  }
  if (state.program.length) pushHistory();
  state.program = [];
  state.selectedPath = [];
  state.insertAt = null;
  state.lastOutcome = null;
  dom.codeInput.value = '';
  dom.codeError.textContent = '';
  sound.play('click');
  renderProgram();
  updateProgramMeta();
  updateNextStep();
}

/* ---------- mode switching and code editor ---------- */

function applyModeVisibility() {
  const isCode = state.mode === 'code';
  dom.paletteWrap.hidden = isCode;
  dom.treeWrap.hidden = isCode;
  dom.codeWrap.hidden = !isCode;
  dom.btnModeBlocks.classList.toggle('is-active', !isCode);
  dom.btnModeCode.classList.toggle('is-active', isCode);
  dom.btnModeBlocks.setAttribute('aria-pressed', String(!isCode));
  dom.btnModeCode.setAttribute('aria-pressed', String(isCode));
  updateTargetHint();
}

function parseCodeInput(showToast = true) {
  const source = dom.codeInput.value;
  if (source.trim() === '') {
    if (state.program.length) pushHistory();
    state.program = [];
    state.selectedPath = [];
    state.lastOutcome = null;
    dom.codeError.textContent = '';
    updateProgramMeta();
    updateNextStep();
    return [];
  }
  const result = parseCode(source);
  if (result.error) {
    dom.codeError.textContent = result.error;
    if (showToast) toast('Code error. Check the message under the editor.');
    sound.play('wrong');
    return null;
  }
  dom.codeError.textContent = '';
  if (programToCode(result.program) !== programToCode(state.program)) pushHistory();
  state.program = result.program;
  state.selectedPath = [];
  state.insertAt = null;
  state.lastOutcome = null;
  updateProgramMeta();
  updateNextStep();
  return result.program;
}

function setMode(mode) {
  if (state.running) {
    toast('Stop the run before switching modes.');
    return;
  }
  if (mode === state.mode) return;
  if (mode === 'code') {
    dom.codeInput.value = programToCode(state.program);
    dom.codeError.textContent = '';
  } else if (!parseCodeInput(true)) {
    return;
  }
  state.mode = mode;
  state.save.settings.codeMode = mode === 'code';
  saveToStorage(window.localStorage, state.save);
  applyModeVisibility();
  if (mode === 'blocks') {
    renderProgram();
    updateProgramMeta();
  }
  updateNextStep();
}

/* ---------- run controls ---------- */

function updateControls() {
  const running = state.running;
  dom.btnRun.classList.toggle('is-stop', running);
  dom.btnRun.innerHTML = running ? `${ic.close}<span>STOP</span>` : `${ic.play}<span>RUN</span>`;
  dom.btnRun.dataset.tip = running
    ? 'Stop BYTE now and return him to START.'
    : 'Run your program from top to bottom. Watch each step light up.';
  dom.btnRun.disabled = false;
  dom.btnResetRun.disabled = running;
  updateHistoryButtons();
  dom.btnLooks.disabled = running;
  dom.btnSpeed.textContent = `${state.save.settings.speed}X`;
  dom.btnSpeed.setAttribute('aria-label', `Speed ${state.save.settings.speed}. Click to change.`);
  dom.board.dataset.speed = String(state.save.settings.speed);
  dom.btnHint.disabled = running;
  dom.btnHelp.disabled = running;
  dom.btnHint.innerHTML = `${ic.hint}<span>HINT</span>`;
  dom.btnHint.classList.toggle('is-nudge', ['crashed', 'incomplete'].includes(state.lastOutcome));
  dom.btnSave.disabled = running;
  dom.btnModeBlocks.disabled = running;
  dom.btnModeCode.disabled = running;
  dom.btnClearProgram.disabled = running;
  dom.btnApplyCode.disabled = running;
  dom.codeInput.disabled = running;
  $$('button', dom.palette).forEach((button) => { button.disabled = running; });
  $$('.level-tab', dom.levelTabs).forEach((button) => { button.disabled = running; });
}

function highlightNode(node) {
  if (state.activeNodeEl) {
    state.activeNodeEl.classList.remove('is-executing', 'is-error');
    state.activeNodeEl = null;
  }
  if (!node) return;
  const el = state.nodeEls.get(node);
  if (el) {
    el.classList.add('is-executing');
    state.activeNodeEl = el;
  }
}

function resetRun() {
  if (state.running) return;
  state.runToken += 1;
  state.cancelRequested = false;
  state.solvedGates = new Set();
  state.run = createRunState(state.parsed);
  state.levelStartedAt = null;
  state.elapsedMs = 0;
  state.lastOutcome = null;
  state.activeNodeEl = null;
  dom.stepCount.textContent = '0';
  dom.board.classList.remove('is-shaking', 'is-won');
  removeCorePop();
  renderBoard();
  updateTimerDisplay();
  updateControls();
  setStatus('ready', 'READY', 'Build a program, then press RUN.');
  say(state.level.talk);
  sound.play('click');
}

function stopRun() {
  if (!state.running) return;
  state.cancelRequested = true;
  state.runToken += 1;
  if (state.gate) {
    const gate = state.gate;
    state.gate = null;
    closeModal(true);
    gate.resolve({ solved: false, cancelled: true, mistakes: gate.mistakes });
  }
  state.running = false;
  state.elapsedMs = state.levelStartedAt ? Date.now() - state.levelStartedAt : state.elapsedMs;
  state.levelStartedAt = null;
  state.lastOutcome = 'stopped';
  updateTimerDisplay();
  highlightNode(null);
  state.run = createRunState(state.parsed, { preSolvedGates: [...state.solvedGates] });
  dom.stepCount.textContent = '0';
  removeCorePop();
  renderBoard();
  updateControls();
  setStatus('stopped', 'STOPPED', 'Run stopped. Edit your program and run again.');
}

async function handleRunEvent(event, token) {
  if (token !== state.runToken) return;
  switch (event.type) {
    case 'move':
      positionBot(event.to.r, event.to.c);
      sound.play('move');
      await pace(230);
      return;
    case 'turn':
      rotateBot(event.direction);
      sound.play('turn');
      await pace(150);
      return;
    case 'zap':
      drawBeam(event.from, event.target || null, event.hit);
      sound.play('zap');
      await pace(140);
      if (token !== state.runToken) return;
      if (event.hit && event.target) {
        const glitchEl = state.boardEls.glitches.find(
          (el) => Number(el.dataset.r) === event.target.r && Number(el.dataset.c) === event.target.c
        );
        if (glitchEl) {
          if (event.destroyed) glitchEl.classList.add('is-dead');
          $$('.boss-hp i', glitchEl).forEach((pip, index) => pip.classList.toggle('is-off', index >= event.hp));
        }
        await pace(260);
      } else {
        await pace(180);
      }
      return;
    case 'gate_open': {
      const gateEl = state.boardEls.gates.find(
        (el) => Number(el.dataset.r) === event.gate.r && Number(el.dataset.c) === event.gate.c
      );
      if (gateEl) gateEl.classList.add('is-open');
      sound.play('open');
      await sleep(240);
      return;
    }
    case 'core': {
      const coreEl = state.boardEls.cores.find((el) => el.dataset.word === event.wordId);
      if (coreEl) coreEl.classList.add('is-collected');
      recordWordSeen(state.save, event.wordId);
      saveToStorage(window.localStorage, state.save);
      renderWordBank();
      renderSignal();
      showCorePop(event.wordId);
      sound.play('core');
      await sleep(1100);
      if (token !== state.runToken) return;
      removeCorePop();
      return;
    }
    case 'win':
      dom.board.classList.add('is-won');
      setStatus('won', 'CLEARED', 'Core rebooted. Sector clear.');
      sound.play('win');
      burst();
      await sleep(900);
      return;
    case 'crash':
      dom.board.classList.add('is-shaking');
      sound.play('crash');
      setTimeout(() => dom.board.classList.remove('is-shaking'), 380);
      await sleep(420);
      return;
    case 'incomplete':
      sound.play('wrong');
      await sleep(80);
      return;
    default:
      return;
  }
}

function openGate(gate, token) {
  return new Promise((resolve) => {
    if (gate.problem) {
      const problem = getMathProblem(gate.problem);
      const quiz = buildMathQuiz(problem);
      state.gate = { kind: 'math', gate, quiz, mistakes: 0, tried: new Set(), resolved: false, token, resolve };
      renderMathGateModal();
      return;
    }
    const level = state.level;
    const targetId = gate.wordId;
    const all = wordsUpToLevel(level.id);
    const known = all.filter((word) => word.id === targetId || word.level < level.id || (state.save.words[word.id]?.seen || 0) > 0);
    const pool = known.slice();
    const rest = all.filter((word) => !pool.some((item) => item.id === word.id));
    for (let i = rest.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    while (pool.length < 3 && rest.length > 0) pool.push(rest.shift());
    const quiz = buildQuiz(level, gate, pool);
    state.gate = { kind: 'word', gate, quiz, mistakes: 0, tried: new Set(), resolved: false, token, resolve };
    renderGateModal();
  });
}

function renderGateModal() {
  const gateState = state.gate;
  if (!gateState) return;
  const word = getWord(gateState.gate.wordId);
  const quiz = gateState.quiz;
  const wrap = dom.modalRoot;
  wrap.innerHTML = '';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = 'modal gate';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'gateTitle');

  const top = document.createElement('div');
  top.className = 'modal-topline';
  const kicker = document.createElement('span');
  kicker.className = 'gate-kicker';
  kicker.textContent = `WORD GATE · ${quiz.mode === 'en2km' ? 'ENGLISH → KHMER' : 'KHMER → ENGLISH'}`;
  const stopButton = document.createElement('button');
  stopButton.type = 'button';
  stopButton.className = 'modal-close';
  stopButton.id = 'gateStopBtn';
  stopButton.textContent = 'STOP RUN';
  top.append(kicker, stopButton);
  modal.appendChild(top);

  const title = document.createElement('h2');
  title.id = 'gateTitle';
  title.textContent = quiz.mode === 'en2km' ? quiz.prompt : 'What does this word mean?';
  modal.appendChild(title);

  if (quiz.mode === 'km2en') {
    const khmer = document.createElement('div');
    khmer.className = 'gate-khmer khmer';
    khmer.lang = 'km';
    khmer.textContent = word.km;
    modal.appendChild(khmer);
  }

  const options = document.createElement('div');
  options.className = 'gate-options';
  quiz.options.forEach((option, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gate-option';
    button.dataset.option = String(index);
    if (quiz.mode === 'en2km') {
      const km = document.createElement('span');
      km.className = 'opt-km khmer';
      km.lang = 'km';
      km.textContent = option.label;
      button.appendChild(km);
    } else {
      const en = document.createElement('span');
      en.className = 'opt-en';
      en.textContent = option.label;
      button.appendChild(en);
    }
    options.appendChild(button);
  });
  modal.appendChild(options);

  const hint = document.createElement('div');
  hint.className = 'gate-hint';
  hint.id = 'gateHint';
  hint.setAttribute('aria-live', 'polite');
  modal.appendChild(hint);

  const foot = document.createElement('div');
  foot.className = 'gate-foot';
  foot.textContent = 'A wrong answer gives you a hint. No lives lost.';
  modal.appendChild(foot);

  backdrop.appendChild(modal);
  wrap.appendChild(backdrop);
  state.modal = 'gate';

  stopButton.addEventListener('click', cancelGate);
  options.addEventListener('click', (event) => {
    const button = event.target.closest('[data-option]');
    if (!button || button.disabled) return;
    handleGateOption(Number(button.dataset.option));
  });
  requestAnimationFrame(() => {
    const first = options.querySelector('.gate-option');
    if (first) first.focus({ preventScroll: true });
  });
}

function handleGateOption(index) {
  const gateState = state.gate;
  if (!gateState || gateState.resolved) return;
  const option = gateState.quiz.options[index];
  if (!option || gateState.tried.has(index)) return;
  const word = getWord(gateState.gate.wordId);
  const modal = $('.modal.gate');
  if (!modal) return;
  const buttons = $$('.gate-option', modal);
  const hint = $('#gateHint', modal);

  if (option.wordId === gateState.gate.wordId) {
    gateState.resolved = true;
    recordWordAnswer(state.save, gateState.gate.wordId, true);
    saveToStorage(window.localStorage, state.save);
    renderWordBank();
    sound.play('correct');
    buttons[index].classList.add('is-correct');
    buttons.forEach((button) => { button.disabled = true; });
    if (hint) hint.textContent = `Correct. ${word.km} = ${word.en}. Gate opening...`;
    if (state.run) {
      const gateIndex = state.run.gates.indexOf(gateState.gate);
      if (gateIndex >= 0) state.solvedGates.add(gateIndex);
    }
    const current = gateState;
    setTimeout(() => {
      if (state.gate !== current) return;
      state.gate = null;
      closeModal(true);
      current.resolve({ solved: true, mistakes: current.mistakes });
    }, 900);
  } else {
    gateState.tried.add(index);
    gateState.mistakes += 1;
    recordWordAnswer(state.save, gateState.gate.wordId, false);
    saveToStorage(window.localStorage, state.save);
    renderWordBank();
    sound.play('wrong');
    buttons[index].classList.add('is-wrong');
    buttons[index].disabled = true;
    if (hint) hint.textContent = `Not quite. ${word.km} means "${word.en}". Pick the matching option.`;
  }
}

function renderMathGateModal() {
  const gateState = state.gate;
  if (!gateState) return;
  const quiz = gateState.quiz;
  const wrap = dom.modalRoot;
  wrap.innerHTML = '';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = 'modal gate math-gate';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'mathGateTitle');

  const top = document.createElement('div');
  top.className = 'modal-topline';
  const kicker = document.createElement('span');
  kicker.className = 'gate-kicker math-kicker';
  kicker.textContent = `${SUBJECTS[quiz.subject].kicker} · ${quiz.topic.toUpperCase()}`;
  const stopButton = document.createElement('button');
  stopButton.type = 'button';
  stopButton.className = 'modal-close';
  stopButton.id = 'gateStopBtn';
  stopButton.textContent = 'STOP RUN';
  top.append(kicker, stopButton);
  modal.appendChild(top);

  const title = document.createElement('h2');
  title.id = 'mathGateTitle';
  title.textContent = SUBJECTS[quiz.subject].title;
  modal.appendChild(title);

  const prompt = document.createElement('div');
  prompt.className = 'math-prompt';
  prompt.textContent = quiz.prompt;
  if (quiz.khmer) {
    const khmer = document.createElement('div');
    khmer.className = 'gate-khmer khmer';
    khmer.lang = 'km';
    khmer.textContent = quiz.khmer;
    modal.appendChild(khmer);
  }
  modal.appendChild(prompt);

  const options = document.createElement('div');
  options.className = `gate-options math-options${quiz.subject === 'math' ? '' : ' is-text'}`;
  quiz.options.forEach((option, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gate-option math-option';
    button.dataset.option = String(index);
    const label = document.createElement('span');
    label.className = 'opt-math';
    label.textContent = option.label;
    button.appendChild(label);
    options.appendChild(button);
  });
  modal.appendChild(options);

  const hint = document.createElement('div');
  hint.className = 'gate-hint math-hint';
  hint.id = 'gateHint';
  hint.setAttribute('aria-live', 'polite');
  modal.appendChild(hint);

  const foot = document.createElement('div');
  foot.className = 'gate-foot';
  foot.textContent = 'A wrong answer gives a hint. No lives lost.';
  modal.appendChild(foot);

  backdrop.appendChild(modal);
  wrap.appendChild(backdrop);
  state.modal = 'gate';

  stopButton.addEventListener('click', cancelGate);
  options.addEventListener('click', (event) => {
    const button = event.target.closest('[data-option]');
    if (!button || button.disabled) return;
    handleMathGateOption(Number(button.dataset.option));
  });
  requestAnimationFrame(() => {
    const first = options.querySelector('.gate-option');
    if (first) first.focus({ preventScroll: true });
  });
}

function handleMathGateOption(index) {
  const gateState = state.gate;
  if (!gateState || gateState.resolved) return;
  const option = gateState.quiz.options[index];
  if (!option || gateState.tried.has(index)) return;
  const modal = $('.modal.gate');
  if (!modal) return;
  const buttons = $$('.gate-option', modal);
  const hint = $('#gateHint', modal);

  if (option.value === gateState.quiz.answer) {
    gateState.resolved = true;
    sound.play('correct');
    buttons[index].classList.add('is-correct');
    buttons.forEach((button) => { button.disabled = true; });
    if (hint) hint.textContent = `Correct. ${gateState.quiz.explanation}`;
    if (state.run) {
      const gateIndex = state.run.gates.indexOf(gateState.gate);
      if (gateIndex >= 0) state.solvedGates.add(gateIndex);
    }
    const current = gateState;
    setTimeout(() => {
      if (state.gate !== current) return;
      state.gate = null;
      closeModal(true);
      current.resolve({ solved: true, mistakes: current.mistakes });
    }, 2000);
  } else {
    gateState.tried.add(index);
    gateState.mistakes += 1;
    sound.play('wrong');
    buttons[index].classList.add('is-wrong');
    buttons[index].disabled = true;
    if (hint) {
      const remaining = buttons.length - gateState.tried.size;
      hint.textContent = `Not quite. ${gateState.quiz.hint}${remaining === 1 ? ' Only one option left.' : ''}`;
    }
  }
}

function cancelGate() {
  const gateState = state.gate;
  if (!gateState || gateState.resolved) return;
  gateState.resolved = true;
  state.gate = null;
  closeModal(true);
  gateState.resolve({ solved: false, cancelled: true, mistakes: gateState.mistakes });
}

async function startRun() {
  if (state.running) return;
  let program = state.program;
  if (state.mode === 'code') {
    const parsed = parseCodeInput(true);
    if (!parsed) return;
    program = parsed;
  }
  if (!program || program.length === 0) {
    toast('Add some commands first.');
    sound.play('wrong');
    return;
  }
  state.cancelRequested = false;
  state.lastOutcome = null;
  state.run = createRunState(state.parsed, { preSolvedGates: [...state.solvedGates] });
  state.levelStartedAt = Date.now();
  state.elapsedMs = 0;
  highlightNode(null);
  dom.board.classList.remove('is-shaking', 'is-won');
  removeCorePop();
  renderBoard();
  dom.stepCount.textContent = '0';
  updateTimerDisplay();
  state.running = true;
  const token = ++state.runToken;
  updateControls();
  setStatus('running', 'RUNNING', 'BYTE is following your program.');
  say('Here we go!', 'go');
  const talkRect = dom.talk.getBoundingClientRect();
  if (talkRect.top < 0 || talkRect.bottom > window.innerHeight) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    dom.talk.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }
  sound.ensure();
  let finishedRun;
  try {
    finishedRun = await runProgram(state.run, program, {
      onCommand(node) {
        if (token !== state.runToken) return;
        highlightNode(node);
        dom.stepCount.textContent = String(state.run.steps + 1);
        dom.statusDetail.textContent = `BYTE > ${labelForNode(node)}`;
      },
      onEvent: (event) => handleRunEvent(event, token),
      onGate: (gate) => openGate(gate, token),
      isCancelled: () => token !== state.runToken || state.cancelRequested,
    });
  } catch (error) {
    console.error(error);
    if (token === state.runToken) {
      state.running = false;
      state.levelStartedAt = null;
      updateControls();
      setStatus('crashed', 'ERROR', 'Something broke in the program. Press RESET RUN and try again.');
    }
    return;
  }
  if (token !== state.runToken) return;
  state.running = false;
  state.elapsedMs = state.levelStartedAt ? Date.now() - state.levelStartedAt : state.elapsedMs;
  state.levelStartedAt = null;
  updateTimerDisplay();
  if (finishedRun.status === 'crashed' && state.activeNodeEl) {
    state.activeNodeEl.classList.remove('is-executing');
    state.activeNodeEl.classList.add('is-error');
  } else {
    highlightNode(null);
  }
  dom.stepCount.textContent = String(state.run.steps);
  handleRunFinished(finishedRun, program);
}

function handleRunFinished(run, program) {
  state.lastOutcome = run.status === 'won'
    ? 'won'
    : run.status === 'crashed'
      ? 'crashed'
      : run.status === 'incomplete'
        ? 'incomplete'
        : 'stopped';
  if (run.status === 'won') {
    const blocks = countNodes(program);
    const timeMs = state.elapsedMs;
    const stars = evaluateStars(run, state.level, blocks);
    const starsBefore = totalStars(state.save);
    recordLevelResult(state.save, state.levelId, { stars, blocks, timeMs });
    saveToStorage(window.localStorage, state.save);
    renderTopbar();
    renderWordBank();
    updateControls();
    setStatus('won', 'CLEARED', 'Core rebooted. Sector clear.');
    say(state.level.win, 'happy');
    openClearModal({ stars, blocks, flaws: run.flaws, program, unlocked: newlyUnlocked(starsBefore, totalStars(state.save)) });
    return;
  }
  updateControls();
  if (run.status === 'crashed') {
    setStatus('crashed', 'CRASHED', run.message);
    // The reason goes in the bubble too: on a phone the status bar is off screen.
    say(`${pick(CRASH_LINES)} ${run.message.replace(/^[^:]*: /, '')}`, 'ouch');
  } else if (run.status === 'incomplete') {
    setStatus('incomplete', 'INCOMPLETE', run.message);
    say(`${pick(SHORT_LINES)} Add commands or raise a REPEAT number.`, 'ouch');
  } else {
    setStatus('stopped', 'STOPPED', run.message || 'Run stopped.');
  }
}

/* ---------- modals ---------- */

function closeModal(force = false) {
  if (state.modal === 'gate' && !force) return;
  dom.modalRoot.innerHTML = '';
  state.modal = null;
  hideTip();
}

function wearSkin(id) {
  state.save.skin = id;
  saveToStorage(window.localStorage, state.save);
  renderTopbar();
  if (!state.running) renderBoard();
  sound.play('correct');
}

function buildRewardRow(unlocked) {
  const row = document.createElement('div');
  const stars = totalStars(state.save);
  if (unlocked.length) {
    const skin = unlocked[unlocked.length - 1];
    row.className = 'reward is-new';
    row.innerHTML = `<span class="reward-art">${botSvg(skin.id)}</span><div><strong>NEW LOOK: ${skin.name}</strong><p>You have ${stars} stars.</p></div>`;
    const wear = document.createElement('button');
    wear.type = 'button';
    wear.className = 'btn btn-secondary';
    wear.textContent = 'WEAR IT';
    wear.addEventListener('click', () => {
      wearSkin(skin.id);
      wear.textContent = 'WEARING';
      wear.disabled = true;
    });
    row.appendChild(wear);
    return row;
  }
  const next = nextSkin(stars);
  if (!next) return row;
  const need = next.stars - stars;
  row.className = 'reward';
  row.innerHTML = `<span class="reward-art is-locked">${botSvg(next.id)}</span><div><strong>NEXT LOOK: ${next.name}</strong><p>${need} more star${need === 1 ? '' : 's'} to unlock.</p></div>`;
  return row;
}

function buildMessageRow(complete) {
  const row = document.createElement('div');
  row.className = 'message-row';
  const label = document.createElement('div');
  label.className = 'ai-kicker';
  label.textContent = complete ? "PIXEL'S MESSAGE DECODED" : "PIXEL'S MESSAGE";
  const words = document.createElement('div');
  words.className = 'signal-words';
  words.innerHTML = dom.signalWords.innerHTML;
  row.append(label, words);
  if (complete) {
    const en = document.createElement('p');
    en.className = 'message-en';
    en.textContent = MESSAGE.en;
    row.appendChild(en);
  }
  return row;
}

function openLooksModal() {
  if (state.running) return;
  closeModal(true);
  const stars = totalStars(state.save);
  const open = unlockedSkins(stars);
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = 'modal wide';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'looksTitle');
  modal.innerHTML = `<div class="modal-topline"><span class="clear-kicker">${stars} / ${LEVELS.length * 3} STARS</span><button type="button" class="modal-close x-close" data-close aria-label="Close">${CLOSE_LABEL}</button></div><h1 class="clear-title" id="looksTitle">BYTE'S LOOKS</h1><div class="looks">${SKINS.map((skin) => {
    const unlocked = open.includes(skin);
    const worn = getSkin(state.save.skin).id === skin.id;
    return `<button type="button" class="look${worn ? ' is-worn' : ''}" data-skin="${skin.id}" aria-pressed="${worn}"${unlocked ? '' : ' disabled'}>${botSvg(skin.id)}<strong>${skin.name}</strong><span>${worn ? 'WEARING' : unlocked ? 'WEAR' : `${skin.stars} STARS`}</span></button>`;
  }).join('')}</div>`;
  backdrop.appendChild(modal);
  dom.modalRoot.appendChild(backdrop);
  state.modal = 'looks';
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop || event.target.closest('[data-close]')) {
      closeModal(true);
      return;
    }
    const look = event.target.closest('[data-skin]');
    if (!look || look.disabled) return;
    wearSkin(look.dataset.skin);
    openLooksModal();
  });
  requestAnimationFrame(() => $('.look.is-worn', modal)?.focus({ preventScroll: true }));
}

function openClearModal({ stars, blocks, flaws, program, unlocked }) {
  const level = state.level;
  const finalLevel = level.id === LEVELS.length;
  const wrap = dom.modalRoot;
  wrap.innerHTML = '';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = 'modal wide';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'clearTitle');

  const head = document.createElement('div');
  head.className = 'clear-head';
  const headText = document.createElement('div');
  const kicker = document.createElement('div');
  kicker.className = 'clear-kicker';
  kicker.textContent = finalLevel ? `CHAPTER 1 COMPLETE · ALL ${LEVELS.length} SECTORS` : `SECTOR ${pad(level.id)} CLEARED`;
  const title = document.createElement('h1');
  title.className = 'clear-title';
  title.id = 'clearTitle';
  title.textContent = finalLevel ? 'THE DOOR IS OPEN' : `${level.title} CLEARED`;
  headText.append(kicker, title);
  const starRow = document.createElement('div');
  starRow.className = 'star-row';
  starRow.setAttribute('aria-label', `${stars} of 3 stars`);
  for (let i = 0; i < 3; i += 1) {
    const star = document.createElement('span');
    star.className = `star-big${i < stars ? ' on' : ''}`;
    star.innerHTML = ic.star;
    starRow.appendChild(star);
  }
  head.append(headText, starRow);
  modal.appendChild(head);

  const sub = document.createElement('p');
  sub.className = 'clear-sub';
  sub.innerHTML = '';
  const subText = document.createElement('span');
  subText.textContent = `BYTE: "${level.win}"`;
  sub.appendChild(subText);
  modal.appendChild(sub);

  const stats = document.createElement('div');
  stats.className = 'clear-stats';
  const makeStat = (label, value) => {
    const box = document.createElement('div');
    box.className = 'clear-stat';
    const l = document.createElement('span');
    l.textContent = label;
    const v = document.createElement('strong');
    v.textContent = value;
    box.append(l, v);
    return box;
  };
  stats.append(
    makeStat('BLOCKS', `${blocks} / ${level.par}`),
    makeStat('MISTAKES', flaws === 0 ? 'FLAWLESS' : String(flaws))
  );
  modal.appendChild(stats);

  const criteria = document.createElement('p');
  criteria.className = 'save-note';
  if (stars === 3) criteria.textContent = 'All 3 stars. Perfect run.';
  else {
    const missing = [];
    if (blocks > level.par) missing.push(`use ${level.par} blocks or fewer`);
    if (flaws > 0) missing.push('answer every gate first time');
    criteria.textContent = `For 3 stars: ${missing.join(' and ')}.`;
  }
  modal.appendChild(criteria);
  modal.appendChild(buildRewardRow(unlocked));
  if (MESSAGE.words.some((id) => level.cores.includes(id))) modal.appendChild(buildMessageRow(finalLevel));

  const aiLog = document.createElement('div');
  aiLog.className = 'ai-log';
  const aiKicker = document.createElement('div');
  aiKicker.className = 'ai-kicker';
  aiKicker.textContent = `AI LOG // ${level.concept}`;
  const aiTitle = document.createElement('h3');
  aiTitle.textContent = level.aiLog.title;
  const aiBody = document.createElement('p');
  aiBody.textContent = level.aiLog.body;
  aiLog.append(aiKicker, aiTitle, aiBody);
  modal.appendChild(aiLog);

  const words = document.createElement('div');
  words.className = 'clear-words';
  for (const wordId of level.cores) {
    const word = getWord(wordId);
    const mastery = masteryState(wordId, state.save.words);
    const pill = document.createElement('span');
    pill.className = 'word-pill';
    const km = document.createElement('span');
    km.className = 'wp-km khmer';
    km.lang = 'km';
    km.textContent = word.km;
    const en = document.createElement('span');
    en.textContent = word.en;
    const badge = document.createElement('span');
    badge.className = 'wp-mastery';
    badge.textContent = MASTERY_LABEL[mastery];
    pill.append(km, en, badge);
    words.appendChild(pill);
  }
  modal.appendChild(words);

  if (finalLevel) {
    const codeLabel = document.createElement('div');
    codeLabel.className = 'final-code-section';
    const codeTitle = document.createElement('h3');
    codeTitle.textContent = 'YOUR WINNING PROGRAM';
    const codeBox = document.createElement('pre');
    codeBox.className = 'final-code';
    codeBox.textContent = programToCode(program);
    codeLabel.append(codeTitle, codeBox);
    modal.appendChild(codeLabel);
  }

  const actions = document.createElement('div');
  actions.className = 'modal-actions';
  const addAction = (label, action, className = 'btn btn-ghost') => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.act = action;
    button.textContent = label;
    actions.appendChild(button);
    return button;
  };
  let primary = null;
  if (finalLevel) {
    primary = addAction('KEEP BUILDING', 'keep', 'btn btn-primary');
    addAction('SAVE CODE', 'save', 'btn btn-secondary');
    addAction(`REPLAY SECTOR ${pad(level.id)}`, 'replay', 'btn btn-ghost');
  } else {
    primary = addAction('NEXT SECTOR', 'next', 'btn btn-primary');
    if (stars < 3) addAction('REPLAY FOR 3 STARS', 'replay', 'btn btn-secondary');
    addAction('SAVE CODE', 'save', 'btn btn-ghost');
  }
  if (finalLevel) {
    const next = document.createElement('p');
    next.className = 'to-be-continued';
    next.textContent = 'TO BE CONTINUED';
    modal.appendChild(next);
  }
  // Directly under the result, so NEXT SECTOR never needs scrolling.
  modal.insertBefore(actions, stats);

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'modal-close x-close is-floating';
  closeButton.dataset.act = 'close';
  closeButton.setAttribute('aria-label', 'Close');
  closeButton.innerHTML = CLOSE_LABEL;
  modal.prepend(closeButton);

  backdrop.appendChild(modal);
  wrap.appendChild(backdrop);
  state.modal = 'clear';

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) closeModal(true);
  });
  actions.addEventListener('click', (event) => {
    const button = event.target.closest('[data-act]');
    if (!button) return;
    const action = button.dataset.act;
    sound.play('click');
    if (action === 'next') {
      closeModal(true);
      selectLevel(level.id + 1);
    } else if (action === 'replay') {
      closeModal(true);
      selectLevel(level.id);
    } else if (action === 'save') {
      closeModal(true);
      openSaveModal();
    } else if (action === 'keep' || action === 'close') {
      closeModal(true);
    }
  });
  closeButton.addEventListener('click', () => {
    closeModal(true);
  });
  requestAnimationFrame(() => {
    if (primary) primary.focus({ preventScroll: true });
  });
}

function renderLeaderboardList(container, entries) {
  container.innerHTML = '';
  if (!entries || entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'leader-empty';
    empty.textContent = 'No scores yet. Finish a sector and be the first name on the board.';
    container.appendChild(empty);
    return;
  }
  entries.forEach((entry, index) => {
    const row = document.createElement('div');
    row.className = 'leader-row';
    const rank = document.createElement('span');
    rank.className = 'rank';
    rank.textContent = `#${index + 1}`;
    const name = document.createElement('span');
    name.className = 'leader-name';
    name.textContent = entry.name;
    const stars = document.createElement('span');
    stars.className = 'leader-stars';
    stars.textContent = `${entry.stars} STARS`;
    const blocks = document.createElement('span');
    blocks.className = 'leader-blocks';
    blocks.textContent = `${entry.totalBlocks ?? 0} BLOCKS`;
    row.append(rank, name, stars, blocks);
    container.appendChild(row);
  });
}

async function refreshLeaderboard() {
  const list = document.getElementById('leaderboardList');
  if (!list) return;
  list.innerHTML = '<div class="leader-empty">Checking the board...</div>';
  try {
    const response = await fetch('/api/leaderboard', { cache: 'no-store' });
    const data = await response.json();
    if (!data.enabled) {
      list.innerHTML = '<div class="leader-empty">The public board is offline in this preview. Once the game is deployed on game.ckmkh.com with its database, scores show up here.</div>';
      return;
    }
    renderLeaderboardList(list, data.entries || []);
  } catch {
    list.innerHTML = '<div class="leader-empty">The public board is offline right now. Your local progress still works.</div>';
  }
}

function openSaveModal() {
  if (state.running) {
    toast('Stop the run before opening Save Code.');
    return;
  }
  closeModal(true);
  const wrap = dom.modalRoot;
  wrap.innerHTML = '';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = 'modal wide';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'saveTitle');

  const top = document.createElement('div');
  top.className = 'modal-topline';
  const kicker = document.createElement('span');
  kicker.className = 'clear-kicker';
  kicker.textContent = 'SAVE / LOAD / CODERS';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'modal-close x-close';
  closeButton.id = 'saveCloseBtn';
  closeButton.setAttribute('aria-label', 'Close');
  closeButton.innerHTML = CLOSE_LABEL;
  top.append(kicker, closeButton);
  modal.appendChild(top);

  const title = document.createElement('h1');
  title.className = 'clear-title';
  title.id = 'saveTitle';
  title.textContent = 'SAVE CODE';
  modal.appendChild(title);

  const sub = document.createElement('p');
  sub.className = 'clear-sub';
  sub.textContent = `Progress saves automatically in this browser. Stars collected: ${totalStars(state.save)} / ${LEVELS.length * 3}. Sectors finished: ${completedCount(state.save)} / ${LEVELS.length}.`;
  modal.appendChild(sub);

  const makeSection = (heading, note) => {
    const section = document.createElement('section');
    section.className = 'save-section';
    const h3 = document.createElement('h3');
    h3.textContent = heading;
    section.appendChild(h3);
    if (note) {
      const p = document.createElement('p');
      p.className = 'save-note';
      p.textContent = note;
      section.appendChild(p);
    }
    return section;
  };

  const codeSection = makeSection('YOUR SAVE CODE', 'Copy this WC1-... code and paste it on another computer to continue there. It contains your progress, no personal data except an optional nickname.');
  const codeArea = document.createElement('textarea');
  codeArea.className = 'save-code-area';
  codeArea.id = 'saveCodeOut';
  codeArea.readOnly = true;
  codeArea.value = exportSaveCode(state.save);
  codeArea.setAttribute('aria-label', 'Your save code');
  const codeRow = document.createElement('div');
  codeRow.className = 'save-row';
  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.className = 'btn btn-primary';
  copyButton.id = 'btnCopyCode';
  copyButton.textContent = 'COPY CODE';
  const copyMsg = document.createElement('div');
  copyMsg.className = 'form-msg';
  copyMsg.id = 'copyMsg';
  codeRow.appendChild(copyButton);
  codeSection.append(codeArea, codeRow, copyMsg);
  modal.appendChild(codeSection);

  const loadSection = makeSection('LOAD A CODE', 'Paste a save code from another browser. This replaces the progress saved in this browser.');
  const importArea = document.createElement('textarea');
  importArea.className = 'save-code-area';
  importArea.id = 'importCodeInput';
  importArea.placeholder = 'WC1-...';
  importArea.setAttribute('aria-label', 'Paste a save code');
  const loadRow = document.createElement('div');
  loadRow.className = 'save-row';
  const loadButton = document.createElement('button');
  loadButton.type = 'button';
  loadButton.className = 'btn btn-secondary';
  loadButton.id = 'btnImportCode';
  loadButton.textContent = 'LOAD CODE';
  loadRow.appendChild(loadButton);
  const importMsg = document.createElement('div');
  importMsg.className = 'form-msg';
  importMsg.id = 'importMsg';
  loadSection.append(importArea, loadRow, importMsg);
  modal.appendChild(loadSection);

  const nameSection = makeSection('CODER NAME', 'Pick a nickname for the Hall of Coders. 2 to 16 letters, numbers, spaces, underscore or hyphen. No real names needed.');
  const nameRow = document.createElement('div');
  nameRow.className = 'save-row';
  const nameInput = document.createElement('input');
  nameInput.className = 'text-input';
  nameInput.id = 'coderNameInput';
  nameInput.type = 'text';
  nameInput.maxLength = NAME_MAX;
  nameInput.placeholder = 'e.g. ByteRunner';
  nameInput.value = state.save.name || '';
  nameInput.setAttribute('aria-label', 'Coder name');
  const saveNameButton = document.createElement('button');
  saveNameButton.type = 'button';
  saveNameButton.className = 'btn btn-secondary';
  saveNameButton.id = 'btnSaveName';
  saveNameButton.textContent = 'SAVE NAME';
  nameRow.append(nameInput, saveNameButton);
  const nameMsg = document.createElement('div');
  nameMsg.className = 'form-msg';
  nameMsg.id = 'nameMsg';
  nameSection.append(nameRow, nameMsg);
  modal.appendChild(nameSection);

  const boardSection = makeSection('HALL OF CODERS', 'Most stars first, then fewest total blocks. One row per save code. No chat, no personal profiles.');
  const boardList = document.createElement('div');
  boardList.className = 'leader-list';
  boardList.id = 'leaderboardList';
  const boardRow = document.createElement('div');
  boardRow.className = 'save-row';
  const postButton = document.createElement('button');
  postButton.type = 'button';
  postButton.className = 'btn btn-primary';
  postButton.id = 'btnPostScore';
  postButton.textContent = 'POST MY SCORE';
  boardRow.appendChild(postButton);
  const boardMsg = document.createElement('div');
  boardMsg.className = 'form-msg';
  boardMsg.id = 'boardMsg';
  boardSection.append(boardList, boardRow, boardMsg);
  modal.appendChild(boardSection);

  const resetSection = makeSection('RESET PROGRESS', 'Erases stars, words and codes saved in this browser. Copy your save code first if you might want it back.');
  const resetButton = document.createElement('button');
  resetButton.type = 'button';
  resetButton.className = 'btn danger-btn';
  resetButton.id = 'btnResetProgress';
  resetButton.textContent = 'RESET ALL PROGRESS';
  resetSection.appendChild(resetButton);
  modal.appendChild(resetSection);

  backdrop.appendChild(modal);
  wrap.appendChild(backdrop);
  state.modal = 'save';

  const close = () => closeModal(true);
  closeButton.addEventListener('click', close);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });

  copyButton.addEventListener('click', async () => {
    const code = codeArea.value;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      codeArea.focus();
      codeArea.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }
    copyMsg.className = `form-msg ${copied ? 'is-ok' : 'is-error'}`;
    copyMsg.textContent = copied ? 'Copied. Keep it somewhere safe.' : 'Could not copy automatically. Select the code and copy it manually.';
    if (copied) toast('Save code copied.');
  });

  loadButton.addEventListener('click', () => {
    const decoded = decodeSaveCode(importArea.value);
    if (decoded.error) {
      importMsg.className = 'form-msg is-error';
      importMsg.textContent = decoded.error;
      return;
    }
    state.save = decoded.save;
    sound.setEnabled(state.save.settings.sound);
    saveToStorage(window.localStorage, state.save);
    closeModal(true);
    const nextLevel = pickInitialLevel();
    selectLevel(nextLevel, { keepModal: true });
    renderAll();
    toast('Progress loaded from the save code.');
  });

  saveNameButton.addEventListener('click', () => {
    const cleaned = sanitizeName(nameInput.value);
    if (!cleaned) {
      nameMsg.className = 'form-msg is-error';
      nameMsg.textContent = 'Use 2 to 16 letters, numbers, spaces, _ or -. No real name needed.';
      return;
    }
    state.save.name = cleaned;
    nameInput.value = cleaned;
    saveToStorage(window.localStorage, state.save);
    nameMsg.className = 'form-msg is-ok';
    nameMsg.textContent = `Coder name saved: ${cleaned}.`;
  });

  postButton.addEventListener('click', async () => {
    boardMsg.className = 'form-msg';
    boardMsg.textContent = '';
    const name = sanitizeName(state.save.name);
    if (!name) {
      boardMsg.className = 'form-msg is-error';
      boardMsg.textContent = 'Save a coder name first.';
      return;
    }
    if (completedCount(state.save) === 0) {
      boardMsg.className = 'form-msg is-error';
      boardMsg.textContent = 'Finish at least one sector before posting a score.';
      return;
    }
    postButton.disabled = true;
    boardMsg.textContent = 'Posting score...';
    try {
      const response = await fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, code: exportSaveCode(state.save) }),
      });
      const data = await response.json();
      if (data.enabled === false && !data.error) {
        boardMsg.className = 'form-msg is-error';
        boardMsg.textContent = 'The public board is not enabled on this deployment yet.';
      } else if (!response.ok || data.error) {
        boardMsg.className = 'form-msg is-error';
        boardMsg.textContent = data.error || 'Could not post the score. Try again later.';
      } else {
        boardMsg.className = 'form-msg is-ok';
        boardMsg.textContent = 'Score posted to the Hall of Coders.';
        renderLeaderboardList(boardList, data.entries || []);
      }
    } catch {
      boardMsg.className = 'form-msg is-error';
      boardMsg.textContent = 'Network error. Could not reach the board.';
    } finally {
      postButton.disabled = false;
    }
  });

  let resetArmed = false;
  resetButton.addEventListener('click', () => {
    if (!resetArmed) {
      resetArmed = true;
      resetButton.textContent = 'CLICK AGAIN TO ERASE';
      resetButton.dataset.armed = '1';
      return;
    }
    state.save = defaultSave();
    saveToStorage(window.localStorage, state.save);
    sound.setEnabled(state.save.settings.sound);
    closeModal(true);
    selectLevel(1, { keepModal: true });
    renderAll();
    toast('Progress reset.');
  });

  refreshLeaderboard();
  requestAnimationFrame(() => {
    if (copyButton) copyButton.focus({ preventScroll: true });
  });
}

/* ---------- hints and how-to ---------- */

function openHintModal() {
  if (state.running) {
    toast('Wait until BYTE finishes this run.');
    return;
  }
  const hints = HINTS[state.levelId] || [];
  if (!hints.length) return;
  state.hintIndex = clamp(state.hintIndex, 0, hints.length - 1);
  renderHintModal();
}

function renderHintModal() {
  const hints = HINTS[state.levelId] || [];
  const index = clamp(state.hintIndex, 0, hints.length - 1);
  const hint = hints[index];
  const isLast = index >= hints.length - 1;
  const hasSolution = Boolean(SOLUTIONS[state.levelId]);
  const wrap = dom.modalRoot;
  wrap.innerHTML = '';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = 'modal hint-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'hintTitle');

  const top = document.createElement('div');
  top.className = 'modal-topline';
  const kicker = document.createElement('span');
  kicker.className = 'clear-kicker';
  kicker.textContent = `MISSION HINT · ${index + 1} / ${hints.length}`;
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'modal-close x-close';
  closeButton.setAttribute('aria-label', 'Close hint');
  closeButton.innerHTML = CLOSE_LABEL;
  closeButton.dataset.act = 'close';
  top.append(kicker, closeButton);
  modal.appendChild(top);

  const title = document.createElement('h2');
  title.id = 'hintTitle';
  title.textContent = hint.title;
  modal.appendChild(title);

  const progress = document.createElement('div');
  progress.className = 'hint-progress';
  progress.setAttribute('aria-hidden', 'true');
  hints.forEach((_, dotIndex) => {
    const dot = document.createElement('span');
    dot.className = `hint-dot${dotIndex <= index ? ' is-on' : ''}`;
    progress.appendChild(dot);
  });
  modal.appendChild(progress);

  const text = document.createElement('p');
  text.className = 'hint-text';
  text.textContent = hint.text;
  modal.appendChild(text);

  const note = document.createElement('p');
  note.className = 'hint-note';
  note.textContent = isLast
    ? (hasSolution ? 'Still stuck? Load the full program and press RUN. You can still edit it.' : 'Close this hint and press RUN when you are ready.')
    : 'Press NEXT HINT for the next step. Hints are free.';
  modal.appendChild(note);

  const actions = document.createElement('div');
  actions.className = 'hint-actions';
  let primary = null;
  const addButton = (label, act, className) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.act = act;
    button.textContent = label;
    actions.appendChild(button);
    return button;
  };
  if (!isLast) {
    addButton('CLOSE', 'close', 'btn btn-ghost');
    primary = addButton('NEXT HINT', 'next', 'btn btn-primary');
  } else {
    if (hasSolution) addButton('LOAD FULL PROGRAM', 'solution', 'btn btn-secondary');
    primary = addButton('CLOSE', 'close', 'btn btn-primary');
  }
  modal.appendChild(actions);
  backdrop.appendChild(modal);
  wrap.appendChild(backdrop);
  state.modal = 'hint';

  const close = () => closeModal(true);
  const onClick = (event) => {
    const button = event.target.closest('[data-act]');
    if (!button) return;
    const act = button.dataset.act;
    sound.play('click');
    if (act === 'next') {
      state.hintIndex = Math.min(index + 1, hints.length - 1);
      renderHintModal();
    } else if (act === 'solution') {
      loadFullSolution();
    } else {
      close();
    }
  };
  modal.addEventListener('click', onClick);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });
  requestAnimationFrame(() => {
    if (primary) primary.focus({ preventScroll: true });
  });
}

function loadFullSolution() {
  const code = SOLUTIONS[state.levelId];
  if (!code) return;
  const parsed = parseCode(code);
  if (parsed.error || !parsed.program) {
    toast('Could not load the sample program.');
    return;
  }
  pushHistory();
  state.program = parsed.program;
  state.selectedPath = [];
  state.insertAt = null;
  state.lastOutcome = null;
  if (state.mode === 'code') {
    dom.codeInput.value = programToCode(state.program);
    dom.codeError.textContent = '';
  } else {
    renderProgram();
  }
  updateProgramMeta();
  updateNextStep();
  updateControls();
  closeModal(true);
  sound.play('correct');
  toast('Full program loaded. Press RUN.');
}

function openHowToModal() {
  closeModal(true);
  const wrap = dom.modalRoot;
  wrap.innerHTML = '';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = 'modal wide howto-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'howtoTitle');

  const top = document.createElement('div');
  top.className = 'modal-topline';
  const kicker = document.createElement('span');
  kicker.className = 'clear-kicker';
  kicker.textContent = 'HOW TO PLAY';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'modal-close x-close';
  closeButton.setAttribute('aria-label', 'Close how to play');
  closeButton.innerHTML = CLOSE_LABEL;
  top.append(kicker, closeButton);
  modal.appendChild(top);

  const title = document.createElement('h1');
  title.className = 'clear-title';
  title.id = 'howtoTitle';
  title.textContent = 'THREE MOVES TO START';
  modal.appendChild(title);

  const sub = document.createElement('p');
  sub.className = 'clear-sub';
  sub.textContent = 'You are the coder. BYTE is the bot. Build a program, run it, and crack a few Khmer words along the way.';
  modal.appendChild(sub);

  const steps = [
    ['01', 'BUILD A PROGRAM', 'Tap commands to add them. Tap a block to add the next command right after it. UNDO takes back a mistake.'],
    ['02', 'PRESS RUN', 'Press RUN. BYTE follows your commands from top to bottom. If he crashes or stops early, edit the program and run again.'],
    ['03', 'CRACK THE WORDS', 'Collect Word Cores to meet Khmer words. Word Gates ask you to match them; later sectors add maths and reading. A wrong answer gives a hint, not a punishment. Stuck? Press HINT.'],
  ];
  const list = document.createElement('div');
  list.className = 'howto-list';
  for (const [num, heading, body] of steps) {
    const step = document.createElement('div');
    step.className = 'howto-step';
    const number = document.createElement('span');
    number.className = 'howto-num';
    number.textContent = num;
    const content = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = heading;
    const p = document.createElement('p');
    p.textContent = body;
    content.append(h3, p);
    step.append(number, content);
    list.appendChild(step);
  }
  modal.appendChild(list);

  const tip = document.createElement('p');
  tip.className = 'save-note';
  tip.textContent = 'Tip: hover or focus a button to see what it does. Use SAVE CODE to move progress to another computer.';
  modal.appendChild(tip);

  const legal = document.createElement('p');
  legal.className = 'save-note howto-legal';
  legal.append('WORDCORE is a CKM original game. ');
  const licenseLink = document.createElement('a');
  licenseLink.href = '/wordcore/LICENSE.txt';
  licenseLink.textContent = 'License';
  const noticeLink = document.createElement('a');
  noticeLink.href = '/wordcore/NOTICE.txt';
  noticeLink.textContent = 'Third-party notices';
  const sourceLink = document.createElement('a');
  sourceLink.href = 'https://github.com/chengkoungmeng-hue/ckm-arcade/tree/main/public/wordcore';
  sourceLink.target = '_blank';
  sourceLink.rel = 'noopener noreferrer';
  sourceLink.textContent = 'Source';
  legal.append(licenseLink, ' · ', noticeLink, ' · ', sourceLink);
  modal.appendChild(legal);

  const actions = document.createElement('div');
  actions.className = 'hint-actions';
  const startButton = document.createElement('button');
  startButton.type = 'button';
  startButton.className = 'btn btn-primary';
  startButton.textContent = "LET'S GO";
  startButton.dataset.act = 'close';
  actions.appendChild(startButton);
  modal.appendChild(actions);

  backdrop.appendChild(modal);
  wrap.appendChild(backdrop);
  state.modal = 'howto';

  const close = () => closeModal(true);
  closeButton.addEventListener('click', close);
  startButton.addEventListener('click', () => {
    sound.play('click');
    close();
  });
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });
  requestAnimationFrame(() => startButton.focus({ preventScroll: true }));
}

/* ---------- event wiring ---------- */

function setupEvents() {
  dom.levelTabs.addEventListener('click', (event) => {
    const tab = event.target.closest('.level-tab');
    if (!tab) return;
    const levelId = Number(tab.dataset.level);
    if (devMode || isLevelUnlocked(state.save, levelId)) {
      sound.play('click');
      selectLevel(levelId);
    } else {
      toast(`Clear Sector ${pad(levelId - 1)} to unlock this sector.`);
      sound.play('wrong');
    }
  });

  dom.btnSave.addEventListener('click', () => {
    sound.play('click');
    openSaveModal();
  });

  dom.btnSound.addEventListener('click', () => {
    state.save.settings.sound = !state.save.settings.sound;
    sound.setEnabled(state.save.settings.sound);
    saveToStorage(window.localStorage, state.save);
    renderTopbar();
    updateControls();
    if (state.save.settings.sound) sound.play('click');
  });

  dom.btnRun.addEventListener('click', () => {
    if (state.running) stopRun();
    else startRun();
  });

  dom.btnResetRun.addEventListener('click', resetRun);

  dom.btnUndo.addEventListener('click', () => restoreEdit());
  dom.btnRedo.addEventListener('click', () => restoreEdit(true));

  dom.btnNext.addEventListener('click', () => {
    sound.play('click');
    selectLevel(state.levelId + 1);
  });

  dom.btnLooks.addEventListener('click', () => {
    sound.play('click');
    openLooksModal();
  });

  // Works during a run too, so a long replay can be sped up.
  dom.btnSpeed.addEventListener('click', () => {
    const { settings } = state.save;
    settings.speed = settings.speed >= MAX_SPEED ? 1 : settings.speed + 1;
    saveToStorage(window.localStorage, state.save);
    updateControls();
    sound.play('click');
  });

  dom.targetHint.addEventListener('click', (event) => {
    if (!event.target.closest('[data-exit]') || state.running) return;
    // Step out to MAIN and continue right after the outermost block.
    const after = state.selectedPath[0].index + 1;
    state.selectedPath = [];
    state.insertAt = after < state.program.length ? after : null;
    sound.play('click');
    renderProgram();
  });

  dom.btnHint.addEventListener('click', () => {
    sound.play('click');
    openHintModal();
  });

  dom.btnHelp.addEventListener('click', () => {
    sound.play('click');
    openHowToModal();
  });

  dom.wordBank.addEventListener('click', onWordBankActivate);

  dom.palette.addEventListener('click', (event) => {
    const button = event.target.closest('[data-add]');
    if (!button || button.disabled) return;
    handleAdd(button.dataset.add);
  });

  dom.programTree.addEventListener('click', handleTreeClick);
  dom.programTree.addEventListener('change', handleTreeChange);

  dom.treeRootLabel.addEventListener('click', (event) => {
    if (event.target.closest('button')) return;
    selectContainer([]);
  });

  dom.btnClearProgram.addEventListener('click', clearProgram);

  dom.btnModeBlocks.addEventListener('click', () => setMode('blocks'));
  dom.btnModeCode.addEventListener('click', () => setMode('code'));

  dom.btnApplyCode.addEventListener('click', () => {
    if (state.running) return;
    const parsed = parseCodeInput(true);
    if (parsed) {
      sound.play('correct');
      toast('Code applied. Press RUN when ready.');
    }
  });

  dom.codeInput.addEventListener('input', () => {
    dom.codeError.textContent = '';
  });

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.isComposing &&
        !state.modal && !state.running && state.mode === 'blocks' &&
        !event.target.closest('input, textarea, select, [contenteditable]')) {
      const key = event.key.toLowerCase();
      if (key === 'z' || (key === 'y' && event.ctrlKey && !event.shiftKey)) {
        event.preventDefault();
        restoreEdit(event.shiftKey || key === 'y');
      }
    }
    if (event.key === 'Escape' && state.modal && state.modal !== 'gate') {
      closeModal(true);
    }
  });

  window.addEventListener('beforeunload', () => {
    saveToStorage(window.localStorage, state.save);
  });
}

function init() {
  cacheDom();
  dom.brandMark.innerHTML = ic.core;
  dom.btnHelp.innerHTML = ic.help;
  dom.btnHelp.dataset.tip = 'How to play: build commands, run BYTE, and pass Word Gates.';
  dom.btnResetRun.dataset.tip = 'Put BYTE back at START and reset this attempt. Your program stays.';
  dom.btnHint.dataset.tip = 'Get a step-by-step hint. Press again for the next hint; the last hint offers the full program.';
  dom.btnUndo.dataset.tip = 'Undo the last edit (Ctrl / Cmd + Z).';
  dom.btnRedo.dataset.tip = 'Restore an undone edit (Ctrl / Cmd + Shift + Z).';
  dom.btnSpeed.dataset.tip = 'How fast BYTE runs.';
  dom.btnClearProgram.dataset.tip = 'Remove every block from the program.';
  dom.btnModeBlocks.dataset.tip = 'Build the program by clicking command blocks.';
  dom.btnModeCode.dataset.tip = 'Type the program as text code instead of using blocks.';
  dom.btnApplyCode.dataset.tip = 'Check the typed code. If it is valid, press RUN to execute it.';
  dom.targetHint.dataset.tip = 'New commands go into the highlighted box. Click MAIN PROGRAM, a LOOP BODY, or THEN / ELSE to change where new commands go.';
  setupTooltips();
  setupEvents();
  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      window.speechSynthesis.getVoices();
    });
  }
  selectLevel(pickInitialLevel());
  setInterval(() => {
    if (state.running) updateTimerDisplay();
  }, 200);
}

init();
