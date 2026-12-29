// Problem gates: maths firewalls, English reading and PIXEL's Khmer message.
// Every problem is multiple choice with a hint and a short worked explanation.
// Written for ages 12-15, one or two steps each, and tied to what BYTE is doing.

export const SUBJECTS = {
  math: { kicker: 'MATH FIREWALL', title: 'Solve the firewall' },
  english: { kicker: 'CODE READER', title: 'Read it like a coder' },
  khmer: { kicker: 'SECRET MESSAGE', title: 'What is PIXEL saying?' },
};

export const MATH_PROBLEMS = {
  stairs_pattern: {
    id: 'stairs_pattern',
    level: 5,
    subject: 'math',
    topic: 'Number patterns',
    prompt: 'Each stair takes 4 commands.\n1 stair: 4    2 stairs: 8    3 stairs: 12\nHow many commands for 10 stairs?',
    choices: ['14', '40', '44'],
    answer: '40',
    hint: 'The rule is: stairs x 4.',
    explanation: '10 x 4 = 40. Your loop needs only 5 blocks for that.',
  },
  loop_equation: {
    id: 'loop_equation',
    level: 6,
    subject: 'math',
    topic: 'Equations',
    prompt: 'A loop moves BYTE 2 tiles each time.\nAfter it, he moves 1 more. Total: 15 tiles.\n2x + 1 = 15\nHow many times did the loop run?',
    choices: ['6', '7', '8'],
    answer: '7',
    hint: 'Take away the 1 first: 2x = 14.',
    explanation: '2x = 14, so x = 7.',
  },
  read_order: {
    id: 'read_order',
    level: 7,
    subject: 'english',
    topic: 'Following instructions',
    prompt: '"Before you move, turn left twice."\nWhich program does this?',
    choices: ['left, left, move', 'move, left, left', 'left, move, left'],
    answer: 'left, left, move',
    hint: '"Before you move" means the turns come first.',
    explanation: 'Turn left twice, and only then move.',
  },
  read_otherwise: {
    id: 'read_otherwise',
    level: 8,
    subject: 'english',
    topic: 'Conditions',
    prompt: '"If it rains, stay inside. Otherwise, play football."\nIn code, which word means "otherwise"?',
    choices: ['REPEAT', 'THEN', 'ELSE'],
    answer: 'ELSE',
    hint: '"Otherwise" is what happens when the IF is not true.',
    explanation: 'IF it rains, stay inside. ELSE, play football.',
  },
  laser_order: {
    id: 'laser_order',
    level: 9,
    subject: 'math',
    topic: 'Order of operations',
    prompt: 'BYTE has 20 energy.\nHe fires 3 lasers. Each one costs 2 + 3 energy.\n20 - 3 x (2 + 3)',
    choices: ['5', '14', '85'],
    answer: '5',
    hint: 'Brackets first, then multiply, then subtract.',
    explanation: '2 + 3 = 5; 3 x 5 = 15; 20 - 15 = 5.',
  },
  robots_ratio: {
    id: 'robots_ratio',
    level: 10,
    subject: 'math',
    topic: 'Proportion',
    prompt: '4 robots open a gate in 6 minutes.\nHow long would 8 robots take at the same speed?',
    choices: ['3 minutes', '10 minutes', '12 minutes'],
    answer: '3 minutes',
    hint: 'Twice as many robots share the same work.',
    explanation: 'Twice the robots, half the time: 6 / 2 = 3 minutes.',
  },
  pixel_message: {
    id: 'pixel_message',
    level: 10,
    subject: 'khmer',
    topic: 'Read the sentence',
    prompt: 'You know every word now. Read the whole message.',
    khmer: 'មនុស្សយន្តឆ្លាតបើកទ្វារ',
    choices: ['The smart robot opens the door.', 'The strong robot wins the code.', 'The fast robot opens the gate.'],
    answer: 'The smart robot opens the door.',
    hint: 'The words are: robot, smart, open, door. In Khmer, "smart" comes after "robot".',
    explanation: 'Robot + smart + open + door. You just read a full Khmer sentence.',
  },
};

export function getMathProblem(id) {
  const problem = MATH_PROBLEMS[id];
  if (!problem) throw new Error(`Unknown math problem: ${id}`);
  return problem;
}

export function buildMathQuiz(problem, rng = Math.random) {
  const options = problem.choices.map((choice) => ({ value: choice, label: choice }));
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return {
    mode: 'math',
    subject: problem.subject,
    topic: problem.topic,
    prompt: problem.prompt,
    khmer: problem.khmer || '',
    options,
    answer: problem.answer,
    hint: problem.hint,
    explanation: problem.explanation,
  };
}
