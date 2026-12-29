// CKM Math Lab: 6 original interactive labs, 30-question challenge, endless practice and answer key.
import { LABS, QUESTIONS } from './math-lab-data.js';
import { TOPICS, fmt, formatY, generateQuestion } from './math-lab-generator.js';

const STORAGE = {
  best: 'arcade:math-lab-best',
  streak: 'arcade:math-lab-streak',
};
const LETTERS = ['A', 'B', 'C', 'D'];
const TOPIC_LABELS = {
  mixed: 'Mixed',
  fractions: 'Fractions',
  'number-line': 'Number line',
  ratio: 'Ratio',
  'area-model': 'Area model',
  balance: 'Balance',
  lines: 'Lines',
};
const el = {
  labGrid: document.getElementById('labGrid'),
  quizPanel: document.getElementById('quizPanel'),
  quizTabs: document.getElementById('quizTabs'),
  answerKey: document.getElementById('answerKey'),
};

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function labTitle(id) {
  return LABS.find((lab) => lab.id === id)?.title || 'Lab';
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    [x, y] = [y, x % y];
  }
  return x;
}

function lcm(a, b) {
  return (a * b) / gcd(a, b);
}

function readNumber(key, max) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isInteger(value) && value >= 0 && value <= max ? value : null;
  } catch {
    return null;
  }
}

function writeNumber(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Private mode or blocked storage: the activities still work.
  }
}

/* ============================================================
   Lab 1: Fraction Bars
   ============================================================ */

const fractionState = {
  a: { num: 3, den: 4 },
  b: { num: 2, den: 3 },
};

function fractionNote(num, den) {
  if (num === 0) return '= 0';
  if (num === den) return '= 1';
  const g = gcd(num, den);
  return g > 1 ? `= ${num / g}/${den / g}` : '';
}

function fractionBarHtml(key, label, f) {
  const cells = Array.from({ length: f.den }, (_, index) => `<span class="frac-cell${index < f.num ? ' is-filled' : ''}"></span>`).join('');
  const note = fractionNote(f.num, f.den);
  return `
    <div class="frac-block" data-frac="${key}">
      <div class="frac-head">
        <span class="lab-chip">${label}</span>
        <span class="frac-value">${f.num}/${f.den}</span>
        ${note ? `<span class="frac-note">${note}</span>` : ''}
      </div>
      <div class="frac-bar frac-bar-${key}" role="img" aria-label="${label}: ${f.num} of ${f.den} parts shaded">${cells}</div>
      <div class="lab-steppers">
        <div class="stepper">
          <span class="stepper-label">Shaded</span>
          <button type="button" class="step-btn" data-frac="${key}" data-field="num" data-delta="-1" aria-label="${label}: one less shaded part">−</button>
          <span class="stepper-value">${f.num}</span>
          <button type="button" class="step-btn" data-frac="${key}" data-field="num" data-delta="1" aria-label="${label}: one more shaded part">+</button>
        </div>
        <div class="stepper">
          <span class="stepper-label">Parts</span>
          <button type="button" class="step-btn" data-frac="${key}" data-field="den" data-delta="-1" aria-label="${label}: one fewer part">−</button>
          <span class="stepper-value">${f.den}</span>
          <button type="button" class="step-btn" data-frac="${key}" data-field="den" data-delta="1" aria-label="${label}: one more part">+</button>
        </div>
      </div>
    </div>`;
}

function renderFractionsLab() {
  const body = document.querySelector('[data-lab-body="fractions"]');
  if (!body) return;
  const { a, b } = fractionState;
  const common = lcm(a.den, b.den);
  const aScaled = a.num * (common / a.den);
  const bScaled = b.num * (common / b.den);
  const relation = aScaled > bScaled ? '>' : aScaled < bScaled ? '<' : '=';
  const compare = relation === '='
    ? `<strong>${a.num}/${a.den} = ${b.num}/${b.den}</strong> · common denominator ${common}: ${aScaled}/${common} = ${bScaled}/${common}`
    : `<strong>${a.num}/${a.den} ${relation} ${b.num}/${b.den}</strong> · common denominator ${common}: ${aScaled}/${common} ${relation} ${bScaled}/${common}`;
  body.innerHTML = `
    <div class="frac-grid">
      ${fractionBarHtml('a', 'Bar A', a)}
      ${fractionBarHtml('b', 'Bar B', b)}
    </div>
    <p class="lab-readout" aria-live="polite">${compare}</p>
    <p class="lab-hint">Tip: multiplying the numerator and denominator by the same number gives an equivalent fraction. Change the parts and shaded counts to compare.</p>`;
}

function initFractionsLab() {
  const body = document.querySelector('[data-lab-body="fractions"]');
  if (!body) return;
  body.addEventListener('click', (event) => {
    const btn = event.target.closest('.step-btn');
    if (!btn) return;
    const key = btn.dataset.frac;
    const field = btn.dataset.field;
    const delta = Number(btn.dataset.delta);
    const f = fractionState[key];
    if (!f) return;
    if (field === 'num') f.num = Math.max(0, Math.min(f.den, f.num + delta));
    if (field === 'den') {
      f.den = Math.max(1, Math.min(12, f.den + delta));
      f.num = Math.min(f.num, f.den);
    }
    renderFractionsLab();
  });
  renderFractionsLab();
}

/* ============================================================
   Lab 2: Number Line Jump
   ============================================================ */

const lineState = { start: -4, op: '+', steps: 7, current: -4, shown: false, timer: null };

function nlX(value) {
  return 30 + (value + 10) * 29;
}

function clearLineTimer() {
  if (lineState.timer) {
    clearTimeout(lineState.timer);
    lineState.timer = null;
  }
}

function lineResult() {
  return lineState.op === '+' ? lineState.start + lineState.steps : lineState.start - lineState.steps;
}

function lineExpression(showResult) {
  const left = `${fmt(lineState.start)} ${lineState.op === '+' ? '+' : '−'} ${lineState.steps}`;
  return showResult ? `${left} = ${fmt(lineResult())}` : `${left} = ?`;
}

function updateLineMarker() {
  const body = document.querySelector('[data-lab-body="number-line"]');
  if (!body) return;
  const marker = body.querySelector('[data-nl-marker]');
  const bubble = body.querySelector('[data-nl-bubble]');
  const expr = body.querySelector('[data-nl-expr]');
  if (marker) marker.setAttribute('transform', `translate(${nlX(lineState.current)}, 105)`);
  if (bubble) bubble.textContent = fmt(lineState.current);
  if (expr) {
    expr.textContent = lineExpression(lineState.shown);
    expr.classList.toggle('is-solved', lineState.shown);
  }
  const startVal = body.querySelector('[data-nl-val="start"]');
  const stepsVal = body.querySelector('[data-nl-val="steps"]');
  if (startVal) startVal.textContent = fmt(lineState.start);
  if (stepsVal) stepsVal.textContent = String(lineState.steps);
  for (const btn of body.querySelectorAll('[data-nl-op]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.nlOp === lineState.op));
    btn.classList.toggle('is-active', btn.dataset.nlOp === lineState.op);
  }
}

function resetLineAnimation() {
  clearLineTimer();
  lineState.current = lineState.start;
  lineState.shown = false;
  updateLineMarker();
}

function jumpLine() {
  clearLineTimer();
  lineState.current = lineState.start;
  lineState.shown = false;
  updateLineMarker();
  const target = lineResult();
  const direction = lineState.op === '+' ? 1 : -1;
  const total = lineState.steps;
  let moved = 0;
  const tick = () => {
    moved += 1;
    lineState.current = lineState.start + direction * moved;
    if (moved >= total) {
      lineState.current = target;
      lineState.shown = true;
      lineState.timer = null;
    } else {
      lineState.timer = setTimeout(tick, 130);
    }
    updateLineMarker();
  };
  lineState.timer = setTimeout(tick, 160);
}

function renderNumberLineLab() {
  const body = document.querySelector('[data-lab-body="number-line"]');
  if (!body) return;
  const ticks = [];
  const labels = [];
  for (let v = -10; v <= 10; v += 1) {
    const x = nlX(v);
    ticks.push(`<line class="nl-tick${v === 0 ? ' is-zero' : ''}" x1="${x}" y1="105" x2="${x}" y2="${v % 5 === 0 ? 116 : 112}"/>`);
    labels.push(`<text class="nl-label${v === 0 ? ' is-zero' : ''}" x="${x}" y="134" text-anchor="middle">${fmt(v)}</text>`);
  }
  body.innerHTML = `
    <div class="nl-lab">
      <p class="lab-expression" data-nl-expr aria-live="polite">${lineExpression(lineState.shown)}</p>
      <svg class="nl-svg" viewBox="0 0 640 150" role="img" aria-label="Number line from minus 10 to 10">
        <line class="nl-axis-line" x1="20" y1="105" x2="620" y2="105"/>
        ${ticks.join('')}
        ${labels.join('')}
        <g class="nl-marker" data-nl-marker transform="translate(${nlX(lineState.current)}, 105)">
          <circle r="11" class="nl-dot"/>
          <text class="nl-bubble" data-nl-bubble y="-19" text-anchor="middle">${fmt(lineState.current)}</text>
        </g>
      </svg>
      <div class="lab-steppers nl-controls">
        <div class="stepper">
          <span class="stepper-label">Start</span>
          <button type="button" class="step-btn" data-nl-start="-1" aria-label="Start: one less">−</button>
          <span class="stepper-value" data-nl-val="start">${fmt(lineState.start)}</span>
          <button type="button" class="step-btn" data-nl-start="1" aria-label="Start: one more">+</button>
        </div>
        <div class="op-toggle" role="group" aria-label="Operation">
          <button type="button" class="step-btn op-btn" data-nl-op="+" aria-pressed="true">+</button>
          <button type="button" class="step-btn op-btn" data-nl-op="−" aria-pressed="false">−</button>
        </div>
        <div class="stepper">
          <span class="stepper-label">Steps</span>
          <button type="button" class="step-btn" data-nl-steps="-1" aria-label="Steps: one less">−</button>
          <span class="stepper-value" data-nl-val="steps">${lineState.steps}</span>
          <button type="button" class="step-btn" data-nl-steps="1" aria-label="Steps: one more">+</button>
        </div>
        <button type="button" class="btn btn-primary" data-nl-jump>Jump</button>
        <button type="button" class="btn btn-ghost" data-nl-reset>Reset</button>
      </div>
      <p class="lab-hint">Tip: adding moves right; subtracting moves left. Subtracting a negative number moves right too.</p>
    </div>`;
  updateLineMarker();
}

function initNumberLineLab() {
  const body = document.querySelector('[data-lab-body="number-line"]');
  if (!body) return;
  body.addEventListener('click', (event) => {
    const startBtn = event.target.closest('[data-nl-start]');
    const stepsBtn = event.target.closest('[data-nl-steps]');
    const opBtn = event.target.closest('[data-nl-op]');
    if (startBtn) {
      lineState.start = Math.max(-10, Math.min(10, lineState.start + Number(startBtn.dataset.nlStart)));
      resetLineAnimation();
    } else if (stepsBtn) {
      lineState.steps = Math.max(1, Math.min(10, lineState.steps + Number(stepsBtn.dataset.nlSteps)));
      resetLineAnimation();
    } else if (opBtn) {
      lineState.op = opBtn.dataset.nlOp;
      resetLineAnimation();
    } else if (event.target.closest('[data-nl-jump]')) {
      jumpLine();
    } else if (event.target.closest('[data-nl-reset]')) {
      resetLineAnimation();
    }
  });
  renderNumberLineLab();
}

/* ============================================================
   Lab 3: Ratio Mixer
   ============================================================ */

const ratioState = { a: 2, b: 3, scale: 1 };

function dotsHtml(count, kind) {
  return Array.from({ length: count }, () => `<span class="ratio-dot dot-${kind}"></span>`).join('');
}

function ratioStepperHtml(field, label, value, unit = '') {
  return `
    <div class="stepper">
      <span class="stepper-label">${label}</span>
      <button type="button" class="step-btn" data-ratio="${field}" data-delta="-1" aria-label="${label}: decrease">−</button>
      <span class="stepper-value">${unit}${value}</span>
      <button type="button" class="step-btn" data-ratio="${field}" data-delta="1" aria-label="${label}: increase">+</button>
    </div>`;
}

function renderRatioLab() {
  const body = document.querySelector('[data-lab-body="ratio"]');
  if (!body) return;
  const { a, b, scale } = ratioState;
  const ay = a * scale;
  const by = b * scale;
  const parts = (a + b) * scale;
  body.innerHTML = `
    <div class="ratio-lab">
      <div class="lab-steppers">
        ${ratioStepperHtml('a', 'Yellow', a)}
        ${ratioStepperHtml('b', 'Blue', b)}
        ${ratioStepperHtml('scale', 'Scale ×', scale)}
      </div>
      <p class="ratio-sentence" aria-live="polite">Recipe <strong>${a} : ${b}</strong> · scale <strong>×${scale}</strong> → <strong>${ay} : ${by}</strong></p>
      <div class="ratio-visual" aria-hidden="true">
        <div class="ratio-group">
          <div class="ratio-dots">${dotsHtml(ay, 'yellow')}</div>
          <span class="ratio-count">${ay} yellow</span>
        </div>
        <div class="ratio-group">
          <div class="ratio-dots">${dotsHtml(by, 'blue')}</div>
          <span class="ratio-count">${by} blue</span>
        </div>
      </div>
      <p class="ratio-note">Multiply both parts by ${scale}: ${a} × ${scale} = ${ay} and ${b} × ${scale} = ${by}. One batch has ${a} + ${b} = ${a + b} parts; ×${scale} gives ${parts} parts in total.</p>
      <p class="lab-hint">Tip: equivalent ratios are made by multiplying both parts by the same number.</p>
    </div>`;
}

function initRatioLab() {
  const body = document.querySelector('[data-lab-body="ratio"]');
  if (!body) return;
  body.addEventListener('click', (event) => {
    const btn = event.target.closest('.step-btn[data-ratio]');
    if (!btn) return;
    const field = btn.dataset.ratio;
    const delta = Number(btn.dataset.delta);
    if (field === 'a') ratioState.a = Math.max(1, Math.min(8, ratioState.a + delta));
    if (field === 'b') ratioState.b = Math.max(1, Math.min(8, ratioState.b + delta));
    if (field === 'scale') ratioState.scale = Math.max(1, Math.min(6, ratioState.scale + delta));
    renderRatioLab();
  });
  renderRatioLab();
}

/* ============================================================
   Lab 4: Area Model Algebra
   ============================================================ */

const areaState = { a: 2, b: 3 };

function xTerm(coeff) {
  return coeff === 1 ? 'x' : `${coeff}x`;
}

function renderAreaModelLab() {
  const body = document.querySelector('[data-lab-body="area-model"]');
  if (!body) return;
  const { a, b } = areaState;
  const U = 34;
  const XU = 4;
  const mx = 42;
  const my = 42;
  const w = (XU + b) * U;
  const h = (XU + a) * U;
  const W = mx + w + 18;
  const H = my + h + 18;
  const xSplit = mx + XU * U;
  const ySplit = my + XU * U;
  const label = (x, y, text, cls = '') => `<text class="am-label${cls ? ` ${cls}` : ''}" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${text}</text>`;
  const svg = `
    <svg class="am-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Area model for (x + ${a})(x + ${b})">
      <rect class="am-outer" x="${mx}" y="${my}" width="${w}" height="${h}" rx="6"/>
      <rect class="am-region am-r1" x="${mx}" y="${my}" width="${XU * U}" height="${XU * U}"/>
      <rect class="am-region am-r2" x="${xSplit}" y="${my}" width="${b * U}" height="${XU * U}"/>
      <rect class="am-region am-r3" x="${mx}" y="${ySplit}" width="${XU * U}" height="${a * U}"/>
      <rect class="am-region am-r4" x="${xSplit}" y="${ySplit}" width="${b * U}" height="${a * U}"/>
      ${label(mx + (XU * U) / 2, my + (XU * U) / 2, 'x²')}
      ${label(xSplit + (b * U) / 2, my + (XU * U) / 2, xTerm(b))}
      ${label(mx + (XU * U) / 2, ySplit + (a * U) / 2, xTerm(a))}
      ${label(xSplit + (b * U) / 2, ySplit + (a * U) / 2, `${a * b}`)}
      ${label(mx + (XU * U) / 2, my - 13, 'x', 'am-edge')}
      ${label(xSplit + (b * U) / 2, my - 13, `${b}`, 'am-edge')}
      ${label(mx - 16, my + (XU * U) / 2, 'x', 'am-edge')}
      ${label(mx - 16, ySplit + (a * U) / 2, `${a}`, 'am-edge')}
    </svg>`;
  body.innerHTML = `
    <div class="area-lab">
      <div class="lab-steppers">
        <div class="stepper">
          <span class="stepper-label">a</span>
          <button type="button" class="step-btn" data-area="a" data-delta="-1" aria-label="a: decrease">−</button>
          <span class="stepper-value">${a}</span>
          <button type="button" class="step-btn" data-area="a" data-delta="1" aria-label="a: increase">+</button>
        </div>
        <div class="stepper">
          <span class="stepper-label">b</span>
          <button type="button" class="step-btn" data-area="b" data-delta="-1" aria-label="b: decrease">−</button>
          <span class="stepper-value">${b}</span>
          <button type="button" class="step-btn" data-area="b" data-delta="1" aria-label="b: increase">+</button>
        </div>
      </div>
      <div class="am-wrap">${svg}</div>
      <p class="am-formula" aria-live="polite">(x + ${a})(x + ${b}) = x² + ${a + b}x + ${a * b}</p>
      <p class="ratio-note">Four regions: x² + ${xTerm(b)} + ${xTerm(a)} + ${a * b} = x² + ${a + b}x + ${a * b}.</p>
      <p class="lab-hint">Tip: the big rectangle has width x + ${b} and height x + ${a}. Its area is the product of the two sides.</p>
    </div>`;
}

function initAreaModelLab() {
  const body = document.querySelector('[data-lab-body="area-model"]');
  if (!body) return;
  body.addEventListener('click', (event) => {
    const btn = event.target.closest('.step-btn[data-area]');
    if (!btn) return;
    const field = btn.dataset.area;
    const delta = Number(btn.dataset.delta);
    if (field === 'a') areaState.a = Math.max(1, Math.min(5, areaState.a + delta));
    if (field === 'b') areaState.b = Math.max(1, Math.min(5, areaState.b + delta));
    renderAreaModelLab();
  });
  renderAreaModelLab();
}

/* ============================================================
   Lab 5: Balance Scale
   ============================================================ */

const BALANCE_PRESETS = [
  { a: 1, b: 5, c: 12 },
  { a: 3, b: 0, c: 18 },
  { a: 2, b: 3, c: 11 },
  { a: 4, b: 2, c: 18 },
];

const balanceState = { preset: 0, removed: false, divided: false };

function balanceX() {
  const p = BALANCE_PRESETS[balanceState.preset];
  return (p.c - p.b) / p.a;
}

function balanceBlocks(count, cls, text = '') {
  return Array.from({ length: count }, () => `<span class="${cls}">${text}</span>`).join('');
}

function renderBalanceLab() {
  const body = document.querySelector('[data-lab-body="balance"]');
  if (!body) return;
  const p = BALANCE_PRESETS[balanceState.preset];
  const x = balanceX();
  const { removed, divided } = balanceState;
  const solved = divided || (p.a === 1 && (p.b === 0 || removed));
  const leftUnits = divided ? 0 : removed ? 0 : p.b;
  const rightUnits = divided ? x : p.c - (removed ? p.b : 0);
  const leftX = divided ? 1 : p.a;
  const xLabel = p.a === 1 ? 'x' : `${p.a}x`;
  let equation;
  if (divided) equation = `x = ${x}`;
  else if (removed || p.b === 0) equation = `${xLabel} = ${p.c - p.b}`;
  else equation = `${xLabel} + ${p.b} = ${p.c}`;

  let status;
  if (solved) status = `Balanced! x = ${x}.`;
  else if (p.b > 0 && !removed) status = `Both sides are balanced. To isolate x, first subtract ${p.b} from both sides.`;
  else if (p.a > 1 && !divided) status = `Now the equation is ${p.a}x = ${p.c - p.b}. Divide both sides by ${p.a}.`;
  else status = `Balanced! x = ${x}.`;

  const presetsHtml = BALANCE_PRESETS.map((item, index) => {
    const label = `${item.a === 1 ? 'x' : `${item.a}x`}${item.b > 0 ? ` + ${item.b}` : ''} = ${item.c}`;
    return `<button type="button" class="quiz-tab balance-preset${index === balanceState.preset ? ' is-active' : ''}" data-balance-preset="${index}" aria-pressed="${index === balanceState.preset}">${label}</button>`;
  }).join('');

  let actions = '';
  if (!solved) {
    if (p.b > 0 && !removed) {
      actions += `<button type="button" class="btn btn-primary" data-balance-act="subtract">Subtract ${p.b} from both sides</button>`;
    }
    if ((p.b === 0 || removed) && !divided && p.a > 1) {
      actions += `<button type="button" class="btn btn-primary" data-balance-act="divide">Divide both sides by ${p.a}</button>`;
    }
  }
  actions += '<button type="button" class="btn btn-ghost" data-balance-act="reset">Reset equation</button>';

  body.innerHTML = `
    <div class="balance-lab">
      <div class="balance-presets" role="group" aria-label="Example equations">${presetsHtml}</div>
      <div class="balance-stage" aria-hidden="true">
        <div class="balance-pan">
          <div class="pan-items">${balanceBlocks(leftX, 'x-block', 'x')}${balanceBlocks(leftUnits, 'unit-block')}</div>
          <span class="pan-label">Left</span>
        </div>
        <div class="balance-sign">=</div>
        <div class="balance-pan">
          <div class="pan-items">${balanceBlocks(rightUnits, 'unit-block')}</div>
          <span class="pan-label">Right</span>
        </div>
      </div>
      <p class="balance-eq${solved ? ' is-solved' : ''}" aria-live="polite">${equation}</p>
      <p class="ratio-note">${status}</p>
      <div class="quiz-actions">${actions}</div>
      <p class="lab-hint">Tip: whatever you do to one side, do the same to the other side to keep the equation balanced.</p>
    </div>`;
}

function initBalanceLab() {
  const body = document.querySelector('[data-lab-body="balance"]');
  if (!body) return;
  body.addEventListener('click', (event) => {
    const presetBtn = event.target.closest('[data-balance-preset]');
    if (presetBtn) {
      balanceState.preset = Number(presetBtn.dataset.balancePreset);
      balanceState.removed = false;
      balanceState.divided = false;
      renderBalanceLab();
      return;
    }
    const actBtn = event.target.closest('[data-balance-act]');
    if (!actBtn) return;
    const act = actBtn.dataset.balanceAct;
    if (act === 'subtract') balanceState.removed = true;
    if (act === 'divide') balanceState.divided = true;
    if (act === 'reset') {
      balanceState.removed = false;
      balanceState.divided = false;
    }
    renderBalanceLab();
  });
  renderBalanceLab();
}

/* ============================================================
   Lab 6: Line Explorer
   ============================================================ */

const graphState = { m: 2, b: 1 };

function renderLinesLab() {
  const body = document.querySelector('[data-lab-body="lines"]');
  if (!body) return;
  const { m, b } = graphState;
  const X0 = 26;
  const Y0 = 20;
  const U = 26;
  const RANGE = 6;
  const px = (x) => X0 + (x + RANGE) * U;
  const py = (y) => Y0 + (RANGE - y) * U;
  const grid = [];
  for (let v = -RANGE; v <= RANGE; v += 1) {
    grid.push(`<line class="graph-grid" x1="${px(v)}" y1="${py(-RANGE)}" x2="${px(v)}" y2="${py(RANGE)}"/>`);
    grid.push(`<line class="graph-grid" x1="${px(-RANGE)}" y1="${py(v)}" x2="${px(RANGE)}" y2="${py(v)}"/>`);
  }
  const xLabels = [-6, -4, -2, 2, 4, 6].map((v) => `<text class="graph-label" x="${px(v)}" y="${py(-RANGE) + 15}" text-anchor="middle">${fmt(v)}</text>`).join('');
  const yLabels = [-6, -4, -2, 2, 4, 6].map((v) => `<text class="graph-label" x="${px(-RANGE) - 6}" y="${py(v)}" text-anchor="end" dominant-baseline="central">${fmt(v)}</text>`).join('');
  const x1 = -RANGE;
  const x2 = RANGE;
  const y1 = m * x1 + b;
  const y2 = m * x2 + b;
  const slopeText = `${m} right 1, ${m > 0 ? 'up' : 'down'} ${Math.abs(m)}`;
  const moveText = m === 0 ? 'A slope of 0 gives a horizontal line.' : `Slope m = ${fmt(m)}: from any point, go 1 right and ${m > 0 ? 'up' : 'down'} ${Math.abs(m)}.`;
  body.innerHTML = `
    <div class="lines-lab">
      <div class="lab-steppers">
        <div class="stepper">
          <span class="stepper-label">Slope m</span>
          <button type="button" class="step-btn" data-line="m" data-delta="-1" aria-label="Slope: decrease">−</button>
          <span class="stepper-value">${fmt(m)}</span>
          <button type="button" class="step-btn" data-line="m" data-delta="1" aria-label="Slope: increase">+</button>
        </div>
        <div class="stepper">
          <span class="stepper-label">y-intercept b</span>
          <button type="button" class="step-btn" data-line="b" data-delta="-1" aria-label="y-intercept: decrease">−</button>
          <span class="stepper-value">${fmt(b)}</span>
          <button type="button" class="step-btn" data-line="b" data-delta="1" aria-label="y-intercept: increase">+</button>
        </div>
      </div>
      <div class="lines-wrap">
        <svg class="lines-svg" viewBox="0 0 364 356" role="img" aria-label="Graph of ${formatY(m, b)}">
          <defs><clipPath id="graphClip"><rect x="${px(-RANGE)}" y="${py(RANGE)}" width="${RANGE * 2 * U}" height="${RANGE * 2 * U}" rx="6"/></clipPath></defs>
          <rect class="graph-bg" x="${px(-RANGE)}" y="${py(RANGE)}" width="${RANGE * 2 * U}" height="${RANGE * 2 * U}" rx="6"/>
          ${grid.join('')}
          <line class="graph-axis" x1="${px(-RANGE)}" y1="${py(0)}" x2="${px(RANGE)}" y2="${py(0)}"/>
          <line class="graph-axis" x1="${px(0)}" y1="${py(-RANGE)}" x2="${px(0)}" y2="${py(RANGE)}"/>
          <line class="graph-line" clip-path="url(#graphClip)" x1="${px(x1)}" y1="${py(y1)}" x2="${px(x2)}" y2="${py(y2)}"/>
          <circle class="graph-point" cx="${px(0)}" cy="${py(b)}" r="5"/>
          <text class="graph-label" x="${px(RANGE)}" y="${py(0) - 6}" text-anchor="end">x</text>
          <text class="graph-label" x="${px(0) + 7}" y="${py(RANGE) + 10}">y</text>
          ${xLabels}
          ${yLabels}
        </svg>
      </div>
      <p class="lines-eq" aria-live="polite">${formatY(m, b)}</p>
      <p class="ratio-note">${moveText} The y-intercept b = ${fmt(b)}: the line crosses the y-axis at (0, ${fmt(b)}).</p>
      <p class="lab-hint">Tip: ${slopeText}; when m = 0 the line is horizontal, and b moves the line up or down.</p>
    </div>`;
}

function initLinesLab() {
  const body = document.querySelector('[data-lab-body="lines"]');
  if (!body) return;
  body.addEventListener('click', (event) => {
    const btn = event.target.closest('.step-btn[data-line]');
    if (!btn) return;
    const field = btn.dataset.line;
    const delta = Number(btn.dataset.delta);
    if (field === 'm') graphState.m = Math.max(-4, Math.min(4, graphState.m + delta));
    if (field === 'b') graphState.b = Math.max(-5, Math.min(5, graphState.b + delta));
    renderLinesLab();
  });
  renderLinesLab();
}

/* ============================================================
   Labs bootstrap
   ============================================================ */

const LAB_INITS = {
  fractions: initFractionsLab,
  'number-line': initNumberLineLab,
  ratio: initRatioLab,
  'area-model': initAreaModelLab,
  balance: initBalanceLab,
  lines: initLinesLab,
};

function renderLabs() {
  el.labGrid.innerHTML = LABS.map(
    (lab) => `
      <section class="lab-card" id="lab-${lab.id}" aria-labelledby="lab-title-${lab.id}">
        <div class="lab-head">
          <div>
            <h3 class="lab-title" id="lab-title-${lab.id}">${escapeHtml(lab.title)}</h3>
            <p class="lab-desc">${escapeHtml(lab.desc)}</p>
          </div>
          <span class="meta-chip">${escapeHtml(lab.grades)}</span>
        </div>
        <div class="lab-body" data-lab-body="${lab.id}"></div>
      </section>`
  ).join('');
  for (const lab of LABS) {
    const init = LAB_INITS[lab.id];
    if (init) init();
  }
}

/* ============================================================
   Challenge + Endless practice
   ============================================================ */

const quiz = {
  mode: 'challenge',
  challenge: { step: 0, answers: Array(QUESTIONS.length).fill(undefined), finished: false, score: 0, best: null },
  practice: {
    topic: 'mixed',
    question: generateQuestion('mixed'),
    selected: undefined,
    streak: 0,
    best: readNumber(STORAGE.streak, 9999),
    total: 0,
    correct: 0,
  },
};

function challengeScore() {
  return quiz.challenge.answers.reduce((sum, selected, index) => sum + (selected === QUESTIONS[index].answer ? 1 : 0), 0);
}

function updateBestScore(score) {
  const best = readNumber(STORAGE.best, QUESTIONS.length);
  if (best === null || score > best) {
    writeNumber(STORAGE.best, score);
    return score;
  }
  return best;
}

function resultMessage(score, total) {
  const ratio = total ? score / total : 0;
  if (score === total) return 'Perfect score. You have mastered all six topics.';
  if (ratio >= 0.8) return 'Great work. Review the explanations for the questions you missed and try again.';
  if (ratio >= 0.5) return 'Good start. Try the matching labs, review the explanations, then try again.';
  return 'Keep practising. Open the labs, read the explanations, then try again.';
}

function renderChallenge() {
  const state = quiz.challenge;
  const total = QUESTIONS.length;
  if (state.finished) {
    state.score = challengeScore();
    const bestLine = state.best === null ? '' : `<p class="result-label">Best score: ${state.best} / ${total}</p>`;
    el.quizPanel.innerHTML = `
      <div class="quiz-result">
        <p class="eyebrow">CHALLENGE COMPLETE</p>
        <p class="result-score">${state.score} / ${total}</p>
        ${bestLine}
        <p class="result-message">${escapeHtml(resultMessage(state.score, total))}</p>
        <div class="quiz-actions">
          <button type="button" class="btn btn-primary" data-action="retry">Try again</button>
          <a class="btn btn-ghost" href="/">All games</a>
        </div>
      </div>`;
    return;
  }

  const step = state.step;
  const q = QUESTIONS[step];
  const selected = state.answers[step];
  const answered = selected !== undefined;
  const isCorrect = answered && selected === q.answer;
  const best = readNumber(STORAGE.best, total);
  const progressValue = step + (answered ? 1 : 0);
  const optionsHtml = q.options
    .map((option, index) => {
      let stateClass = '';
      if (answered) {
        if (index === q.answer) stateClass = ' is-correct';
        else if (index === selected) stateClass = ' is-wrong';
      }
      return `<button type="button" class="option-btn${stateClass}" data-option="${index}"${answered ? ' disabled' : ''}>
        <span class="option-key">${LETTERS[index]}</span><span>${escapeHtml(option)}</span>
      </button>`;
    })
    .join('');

  const feedbackHtml = answered
    ? `<div class="quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}">
        <p class="feedback-title">${isCorrect ? 'Correct!' : 'Not quite.'}</p>
        <p class="feedback-text">${escapeHtml(q.explanation)}</p>
        <p class="feedback-sim">Explore this idea: <a href="#lab-${q.lab}">${escapeHtml(labTitle(q.lab))} lab</a></p>
        <div class="quiz-actions">
          <button type="button" class="btn btn-primary quiz-next" data-action="next">${step + 1 === total ? 'See my score' : 'Next question'}</button>
        </div>
      </div>`
    : '';

  el.quizPanel.innerHTML = `
    <div class="quiz-top">
      <span>Question ${step + 1} of ${total}</span>
      ${best !== null ? `<span class="quiz-best">Best: ${best} / ${total}</span>` : ''}
    </div>
    <progress class="quiz-progress" max="${total}" value="${progressValue}" aria-label="Challenge progress">${progressValue} / ${total}</progress>
    <span class="meta-chip quiz-topic">${escapeHtml(labTitle(q.lab))}</span>
    <h3 class="quiz-question" tabindex="-1">${escapeHtml(q.prompt)}</h3>
    <div class="quiz-options">${optionsHtml}</div>
    ${feedbackHtml}`;
}

function renderPractice() {
  const state = quiz.practice;
  const q = state.question;
  const answered = state.selected !== undefined;
  const isCorrect = answered && state.selected === q.answer;
  const best = state.best === null ? '—' : state.best;
  const topicButtons = ['mixed', ...TOPICS]
    .map((topic) => {
      const active = state.topic === topic;
      return `<button type="button" class="quiz-tab practice-topic${active ? ' is-active' : ''}" data-topic="${topic}" aria-pressed="${active}">${escapeHtml(TOPIC_LABELS[topic])}</button>`;
    })
    .join('');
  const optionsHtml = q.options
    .map((option, index) => {
      let stateClass = '';
      if (answered) {
        if (index === q.answer) stateClass = ' is-correct';
        else if (index === state.selected) stateClass = ' is-wrong';
      }
      return `<button type="button" class="option-btn${stateClass}" data-practice-option="${index}"${answered ? ' disabled' : ''}>
        <span class="option-key">${LETTERS[index]}</span><span>${escapeHtml(option)}</span>
      </button>`;
    })
    .join('');
  const feedbackHtml = answered
    ? `<div class="quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}">
        <p class="feedback-title">${isCorrect ? 'Correct!' : 'Not quite.'}</p>
        <p class="feedback-text">${escapeHtml(q.explanation)}</p>
        <p class="feedback-sim">Explore this idea: <a href="#lab-${q.lab}">${escapeHtml(labTitle(q.lab))} lab</a></p>
        <div class="quiz-actions">
          <button type="button" class="btn btn-primary quiz-next" data-action="practice-next">Next question</button>
        </div>
      </div>`
    : '';

  el.quizPanel.innerHTML = `
    <div class="practice-topics" role="group" aria-label="Practice topic">${topicButtons}</div>
    <div class="quiz-top">
      <span>Endless practice · ${escapeHtml(TOPIC_LABELS[state.topic])}</span>
      <span class="quiz-best">Streak: ${state.streak} · Best: ${best}</span>
    </div>
    <span class="meta-chip quiz-topic">${escapeHtml(labTitle(q.lab))}</span>
    <h3 class="quiz-question" tabindex="-1">${escapeHtml(q.prompt)}</h3>
    <div class="quiz-options">${optionsHtml}</div>
    ${feedbackHtml}`;
}

function renderQuiz() {
  if (el.quizTabs) {
    for (const btn of el.quizTabs.querySelectorAll('[data-quiz-mode]')) {
      const active = btn.dataset.quizMode === quiz.mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    }
  }
  if (quiz.mode === 'challenge') renderChallenge();
  else renderPractice();
}

function selectChallengeOption(optionIndex) {
  const state = quiz.challenge;
  if (state.finished || state.answers[state.step] !== undefined) return;
  state.answers[state.step] = optionIndex;
  renderChallenge();
  const next = el.quizPanel.querySelector('.quiz-next');
  if (next) next.focus();
}

function nextChallenge() {
  const state = quiz.challenge;
  if (state.finished || state.answers[state.step] === undefined) return;
  if (state.step + 1 >= QUESTIONS.length) {
    state.finished = true;
    state.best = updateBestScore(challengeScore());
    renderChallenge();
    return;
  }
  state.step += 1;
  renderChallenge();
  const question = el.quizPanel.querySelector('.quiz-question');
  if (question) question.focus();
}

function resetChallenge() {
  quiz.challenge = { step: 0, answers: Array(QUESTIONS.length).fill(undefined), finished: false, score: 0, best: quiz.challenge.best };
  renderChallenge();
  const question = el.quizPanel.querySelector('.quiz-question');
  if (question) question.focus();
}

function selectPracticeOption(optionIndex) {
  const state = quiz.practice;
  if (state.selected !== undefined) return;
  const q = state.question;
  state.selected = optionIndex;
  state.total += 1;
  if (optionIndex === q.answer) {
    state.correct += 1;
    state.streak += 1;
    if (state.best === null || state.streak > state.best) {
      state.best = state.streak;
      writeNumber(STORAGE.streak, state.streak);
    }
  } else {
    state.streak = 0;
  }
  renderPractice();
  const next = el.quizPanel.querySelector('.quiz-next');
  if (next) next.focus();
}

function nextPractice() {
  const state = quiz.practice;
  state.question = generateQuestion(state.topic);
  state.selected = undefined;
  renderPractice();
  const question = el.quizPanel.querySelector('.quiz-question');
  if (question) question.focus();
}

function setPracticeTopic(topic) {
  const state = quiz.practice;
  if (state.topic === topic) return;
  state.topic = topic;
  state.question = generateQuestion(topic);
  state.selected = undefined;
  state.streak = 0;
  renderPractice();
  const question = el.quizPanel.querySelector('.quiz-question');
  if (question) question.focus();
}

if (el.quizTabs) {
  el.quizTabs.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-quiz-mode]');
    if (!btn) return;
    quiz.mode = btn.dataset.quizMode;
    renderQuiz();
  });
}

el.quizPanel.addEventListener('click', (event) => {
  const topicBtn = event.target.closest('.practice-topic');
  if (topicBtn) {
    setPracticeTopic(topicBtn.dataset.topic);
    return;
  }
  if (quiz.mode === 'challenge') {
    const option = event.target.closest('.option-btn[data-option]');
    if (option) {
      selectChallengeOption(Number(option.dataset.option));
      return;
    }
    const action = event.target.closest('[data-action]');
    if (!action) return;
    if (action.dataset.action === 'next') nextChallenge();
    if (action.dataset.action === 'retry') resetChallenge();
  } else {
    const option = event.target.closest('.option-btn[data-practice-option]');
    if (option) {
      selectPracticeOption(Number(option.dataset.practiceOption));
      return;
    }
    const action = event.target.closest('[data-action]');
    if (action && action.dataset.action === 'practice-next') nextPractice();
  }
});

el.quizPanel.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  const options = Array.from(el.quizPanel.querySelectorAll('.option-btn:not(:disabled)'));
  if (!options.length) return;
  const current = options.indexOf(document.activeElement);
  if (current === -1) return;
  event.preventDefault();
  const delta = event.key === 'ArrowDown' ? 1 : -1;
  options[(current + delta + options.length) % options.length].focus();
});

/* ============================================================
   Answer key
   ============================================================ */

function renderAnswerKey() {
  el.answerKey.innerHTML = QUESTIONS.map((q, index) => `
    <li>
      <strong>Q${index + 1} (${escapeHtml(labTitle(q.lab))}).</strong> ${escapeHtml(q.prompt)}
      <br>Answer: <span class="answer-correct">${escapeHtml(q.options[q.answer])}</span> — ${escapeHtml(q.explanation)}
    </li>`).join('');
}

renderLabs();
renderAnswerKey();
renderQuiz();
