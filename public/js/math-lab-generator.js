// Endless-practice question generator for CKM Math Lab.
// Pure functions (no DOM), so the same generator can be unit-tested in Node.

export const TOPICS = ['fractions', 'number-line', 'ratio', 'area-model', 'balance', 'lines'];

const MINUS = '−';

export function fmt(n) {
  return String(n).replace('-', MINUS);
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function shuffle(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    [x, y] = [y, x % y];
  }
  return x;
}

function makeChoices(rng, correct, distractors) {
  const seen = new Set([correct]);
  const options = [correct];
  for (const item of distractors) {
    if (item === undefined || item === null) continue;
    const text = String(item);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    options.push(text);
  }
  if (options.length < 4) {
    throw new Error(`Not enough unique options for "${correct}" (got ${options.length})`);
  }
  const four = shuffle(rng, options.slice(0, 4));
  return { options: four, answer: four.indexOf(correct) };
}

function numericChoices(rng, correct, candidates) {
  const strings = [fmt(correct)];
  const add = (value) => {
    if (Number.isFinite(value)) {
      const text = fmt(value);
      if (!strings.includes(text)) strings.push(text);
    }
  };
  for (const value of candidates) add(value);
  let delta = 1;
  while (strings.length < 4) {
    add(correct + delta);
    add(correct - delta);
    delta += 1;
  }
  const four = shuffle(rng, strings.slice(0, 4));
  return { options: four, answer: four.indexOf(fmt(correct)) };
}

export function formatY(m, b) {
  let term;
  if (m === 1) term = 'x';
  else if (m === -1) term = `${MINUS}x`;
  else term = `${fmt(m)}x`;
  let tail = '';
  if (b > 0) tail = ` + ${b}`;
  else if (b < 0) tail = ` ${MINUS} ${Math.abs(b)}`;
  return `y = ${term}${tail}`;
}

function xTerm(coeff) {
  return coeff === 1 ? 'x' : `${coeff}x`;
}

function genFractions(rng) {
  const type = pick(rng, ['compare', 'equivalent', 'add']);

  if (type === 'compare') {
    const dens = [2, 3, 4, 5, 6, 8, 10, 12];
    let n1;
    let d1;
    let n2;
    let d2;
    do {
      d1 = pick(rng, dens);
      d2 = pick(rng, dens);
      n1 = randInt(rng, 1, d1 - 1);
      n2 = randInt(rng, 1, d2 - 1);
    } while (n1 * d2 === n2 * d1);
    const askGreater = rng() < 0.5;
    const f1 = `${n1}/${d1}`;
    const f2 = `${n2}/${d2}`;
    const firstIsGreater = n1 * d2 > n2 * d1;
    const correct = (askGreater ? firstIsGreater : !firstIsGreater) ? f1 : f2;
    const choices = makeChoices(rng, correct, [correct === f1 ? f2 : f1, 'They are equal', 'You cannot compare them']);
    return {
      lab: 'fractions',
      prompt: `Which fraction is ${askGreater ? 'greater' : 'smaller'}: ${f1} or ${f2}?`,
      ...choices,
      explanation: `Compare cross products: ${n1} × ${d2} = ${n1 * d2} and ${n2} × ${d1} = ${n2 * d1}, so ${firstIsGreater ? f1 : f2} is ${askGreater ? 'greater' : 'smaller'} than ${firstIsGreater ? f2 : f1}.`,
    };
  }

  if (type === 'equivalent') {
    let n;
    let d;
    do {
      d = randInt(rng, 2, 10);
      n = randInt(rng, 1, d - 1);
    } while (gcd(n, d) !== 1 || d <= 2);
    const k = randInt(rng, 2, 5);
    const correct = `${n * k}/${d * k}`;
    const choices = makeChoices(rng, correct, [
      `${n + k}/${d + k}`,
      `${n}/${d * k}`,
      `${n * k}/${d}`,
      `${d * k}/${n * k}`,
    ]);
    return {
      lab: 'fractions',
      prompt: `Which fraction is equivalent to ${n}/${d}?`,
      ...choices,
      explanation: `Multiply the numerator and denominator by ${k}: ${n} × ${k} = ${n * k} and ${d} × ${k} = ${d * k}, so ${n}/${d} = ${correct}.`,
    };
  }

  // add fractions with the same denominator
  let d;
  let n1;
  let n2;
  do {
    d = pick(rng, [4, 5, 6, 7, 8, 9, 10, 12]);
    n1 = randInt(rng, 1, d - 2);
    n2 = randInt(rng, 1, d - 1 - n1);
  } while (gcd(n1 + n2, d) !== 1);
  const correct = `${n1 + n2}/${d}`;
  const choices = makeChoices(rng, correct, [
    `${n1 + n2}/${d + d}`,
    `${n1 * n2}/${d}`,
    `${n1 + n2 + 1}/${d}`,
    `${n1 + n2}/${d + 1}`,
  ]);
  return {
    lab: 'fractions',
    prompt: `What is ${n1}/${d} + ${n2}/${d}?`,
    ...choices,
    explanation: `The denominators are the same, so add the numerators: ${n1} + ${n2} = ${n1 + n2}. The answer is ${correct}.`,
  };
}

function genNumberLine(rng) {
  const a = randInt(rng, -10, 10);
  const b = randInt(rng, 1, 10);
  const op = rng() < 0.5 ? '+' : MINUS;
  const correct = op === '+' ? a + b : a - b;
  const other = op === '+' ? a - b : a + b;
  const choices = numericChoices(rng, correct, [other, -correct, correct + 1, correct - 1]);
  return {
    lab: 'number-line',
    prompt: `What is ${fmt(a)} ${op} ${b}?`,
    ...choices,
    explanation: `Start at ${fmt(a)} and move ${b} steps ${op === '+' ? 'right' : 'left'} on the number line. You land on ${fmt(correct)}.`,
  };
}

function genRatio(rng) {
  const type = pick(rng, ['equivalent', 'recipe']);

  if (type === 'equivalent') {
    let a;
    let b;
    do {
      a = randInt(rng, 1, 6);
      b = randInt(rng, 1, 6);
    } while (a === b);
    const k = randInt(rng, 2, 5);
    const correct = `${a * k} : ${b * k}`;
    const choices = makeChoices(rng, correct, [
      `${a + k} : ${b + k}`,
      `${a * k} : ${b}`,
      `${a} : ${b * k}`,
      `${b * k} : ${a * k}`,
    ]);
    return {
      lab: 'ratio',
      prompt: `Which ratio is equivalent to ${a} : ${b}?`,
      ...choices,
      explanation: `Multiply both parts by ${k}: ${a} × ${k} = ${a * k} and ${b} × ${k} = ${b * k}, so ${a} : ${b} = ${correct}.`,
    };
  }

  const a = randInt(rng, 1, 5);
  const b = randInt(rng, 2, 6);
  const k = randInt(rng, 2, 5);
  const correct = b * k;
  const choices = numericChoices(rng, correct, [b, b * k + a, b * k - 1, a * k]);
  return {
    lab: 'ratio',
    prompt: `A recipe uses ${a} cups of flour for every ${b} cups of milk. If you use ${a * k} cups of flour, how many cups of milk do you need?`,
    ...choices,
    explanation: `${a * k} cups of flour is ${k} times ${a} cups, so multiply the milk by ${k}: ${b} × ${k} = ${correct} cups.`,
  };
}

function genAreaModel(rng) {
  const type = pick(rng, ['expand', 'scale']);

  if (type === 'expand') {
    const a = randInt(rng, 1, 5);
    const b = randInt(rng, 1, 5);
    const correct = `x² + ${a + b}x + ${a * b}`;
    const choices = makeChoices(rng, correct, [
      `x² + ${a * b}x + ${a + b}`,
      `x² + ${a + b + 1}x + ${a * b}`,
      `x² + ${a + b}x + ${a * b + 1}`,
      `x² + ${a + b}x`,
      `x² + ${a + b - 1}x + ${a * b}`,
      `x² + ${a * b}`,
    ]);
    return {
      lab: 'area-model',
      prompt: `Expand (x + ${a})(x + ${b}).`,
      ...choices,
      explanation: `Area model: x² + ${xTerm(a)} + ${xTerm(b)} + ${a * b} = x² + ${a + b}x + ${a * b}.`,
    };
  }

  const k = randInt(rng, 2, 5);
  const a = randInt(rng, 1, 6);
  const correct = `${k}x + ${k * a}`;
  const choices = makeChoices(rng, correct, [
    `${k}x + ${a}`,
    `${k}x + ${k + a}`,
    `${k * a}x`,
    `x + ${k * a}`,
  ]);
  return {
    lab: 'area-model',
    prompt: `Expand ${k}(x + ${a}).`,
    ...choices,
    explanation: `Multiply each term inside the brackets by ${k}: ${k} × x + ${k} × ${a} = ${correct}.`,
  };
}

function genBalance(rng) {
  const type = pick(rng, ['add', 'subtract', 'multiply', 'two-step']);

  if (type === 'add') {
    const x = randInt(rng, 2, 12);
    const a = randInt(rng, 2, 10);
    const b = x + a;
    const choices = makeChoices(rng, `x = ${x}`, [`x = ${b + a}`, `x = ${a}`, `x = ${b}`, `x = ${x + 1}`, `x = ${x - 1}`]);
    return {
      lab: 'balance',
      prompt: `Solve for x: x + ${a} = ${b}.`,
      ...choices,
      explanation: `Subtract ${a} from both sides: x = ${b} − ${a} = ${x}.`,
    };
  }

  if (type === 'subtract') {
    const x = randInt(rng, 4, 15);
    const a = randInt(rng, 2, 9);
    const c = x - a;
    const choices = makeChoices(rng, `x = ${x}`, [`x = ${c - a}`, `x = ${x + a}`, `x = ${c}`, `x = ${x - 1}`, `x = ${x + 1}`]);
    return {
      lab: 'balance',
      prompt: `Solve for x: x ${MINUS} ${a} = ${fmt(c)}.`,
      ...choices,
      explanation: `Add ${a} to both sides: x = ${fmt(c)} + ${a} = ${x}.`,
    };
  }

  if (type === 'multiply') {
    const a = randInt(rng, 2, 6);
    const x = randInt(rng, 2, 10);
    const b = a * x;
    const choices = makeChoices(rng, `x = ${x}`, [`x = ${b - a}`, `x = ${b + a}`, `x = ${b}`, `x = ${x + 1}`, `x = ${x - 1}`]);
    return {
      lab: 'balance',
      prompt: `Solve for x: ${a}x = ${b}.`,
      ...choices,
      explanation: `Divide both sides by ${a}: x = ${b} ÷ ${a} = ${x}.`,
    };
  }

  const a = randInt(rng, 2, 5);
  const x = randInt(rng, 2, 9);
  const c = randInt(rng, 1, 9);
  const d = a * x + c;
  const choices = makeChoices(rng, `x = ${x}`, [
    `x = ${d - c}`,
    `x = ${Math.round(d / a)}`,
    `x = ${x + 1}`,
    `x = ${x - 1}`,
    `x = ${d + c}`,
  ]);
  return {
    lab: 'balance',
    prompt: `Solve for x: ${a}x + ${c} = ${d}.`,
    ...choices,
    explanation: `Subtract ${c} from both sides: ${a}x = ${d - c}. Then divide by ${a}: x = ${x}.`,
  };
}

function genLines(rng) {
  const type = pick(rng, ['slope', 'intercept', 'point']);

  if (type === 'slope') {
    const m = pick(rng, [-4, -3, -2, -1, 1, 2, 3, 4]);
    const b = randInt(rng, -5, 5);
    const choices = numericChoices(rng, m, [b, -m, m + 1, m - 1, b + 1]);
    return {
      lab: 'lines',
      prompt: `What is the slope of the line ${formatY(m, b)}?`,
      ...choices,
      explanation: `In y = mx + b form, m is the slope. Here m = ${fmt(m)}.`,
    };
  }

  if (type === 'intercept') {
    const m = pick(rng, [-3, -2, -1, 1, 2, 3]);
    const b = randInt(rng, -5, 5);
    const choices = numericChoices(rng, b, [m, -b, b + 1, b - 1, m + 1]);
    return {
      lab: 'lines',
      prompt: `What is the y-intercept of the line ${formatY(m, b)}?`,
      ...choices,
      explanation: `In y = mx + b form, b is the y-intercept. Here b = ${fmt(b)}.`,
    };
  }

  const m = pick(rng, [-3, -2, -1, 1, 2, 3]);
  let b = randInt(rng, -4, 4);
  if (b === 0) b = 1;
  const x0 = pick(rng, [-3, -2, -1, 1, 2, 3]);
  const y0 = m * x0 + b;
  const correct = `(${fmt(x0)}, ${fmt(y0)})`;
  const choices = makeChoices(rng, correct, [
    `(${fmt(x0)}, ${fmt(y0 + 1)})`,
    `(${fmt(x0)}, ${fmt(y0 - 1)})`,
    `(${fmt(x0 + 1)}, ${fmt(y0)})`,
    `(${fmt(x0)}, ${fmt(m * x0)})`,
  ]);
  return {
    lab: 'lines',
    prompt: `Which point lies on the line ${formatY(m, b)}?`,
    ...choices,
    explanation: `Substitute x = ${fmt(x0)}: y = ${fmt(m)} × ${fmt(x0)} + ${fmt(b)} = ${fmt(y0)}, so ${correct} is on the line.`,
  };
}

const GENERATORS = {
  fractions: genFractions,
  'number-line': genNumberLine,
  ratio: genRatio,
  'area-model': genAreaModel,
  balance: genBalance,
  lines: genLines,
};

let sequence = 0;

export function generateQuestion(topic = 'mixed', rng = Math.random) {
  const chosen = topic === 'mixed' ? pick(rng, TOPICS) : topic;
  const generator = GENERATORS[chosen];
  if (!generator) throw new Error(`Unknown topic: ${topic}`);
  const question = generator(rng);
  sequence += 1;
  return { ...question, id: `gen-${sequence}`, generated: true };
}
