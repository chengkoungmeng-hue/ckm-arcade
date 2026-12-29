// Ten-sector first chapter. Maps are ASCII grids:
//   # wall   . floor   S start   E exit   X glitch   B boss glitch (3 hits)
//   1..9 word cores (mapped through `cores`)
//   a..z gates (mapped through `gates`)
//
// Pacing rules for the chapter (see CURRICULUM.md):
//   - Sector 1 is winnable in three clicks with no quiz.
//   - One new programming idea per sector, at most two new words, at most three gates.
//   - `talk` is the only text a player must read, so it carries the instruction.

export const LEVELS = [
  {
    id: 1,
    title: 'WAKE UP',
    concept: 'COMMANDS',
    tagline: 'Your code. His legs.',
    talk: 'Hey! Can you hear me? I am BYTE. I can only move when you tell me to. Get me to the green EXIT!',
    story: 'Phnom Penh, 2089. The power is out and every screen is dark, except yours.',
    mission: 'Add MOVE until BYTE can reach the EXIT, then press RUN.',
    briefing: ['One MOVE = one tile forward.'],
    newCommands: ['move'],
    commands: ['move'],
    par: 3,
    map: [
      '######',
      '#S1.E#',
      '######',
    ],
    cores: ['tov'],
    gates: [],
    reviewWords: [],
    win: 'I can walk again! Wait... my antenna is picking up a signal. Someone is out there.',
    aiLog: {
      title: 'COMMANDS',
      body: 'A program is a list of commands. The computer does each one, in order, and nothing else.',
    },
  },
  {
    id: 2,
    title: 'FIRST TURN',
    concept: 'SEQUENCE',
    tagline: 'Order matters.',
    talk: 'The signal is in Khmer! It is signed PIXEL. Follow it with me. LEFT and RIGHT turn me on the spot, then MOVE walks.',
    story: 'PIXEL is sending a four-word message. Nobody else has answered it.',
    mission: 'Turn BYTE through the corridor and reach the EXIT.',
    briefing: ['LEFT and RIGHT are BYTE\'s left and right, not yours.', 'A purple gate asks about a word you have collected.'],
    newCommands: ['left', 'right'],
    commands: ['move', 'left', 'right'],
    par: 8,
    map: [
      '#######',
      '#S1.###',
      '###.###',
      '###a2E#',
      '#######',
    ],
    cores: ['chhveng', 'sdam'],
    gates: [{ word: 'tov', mode: 'km2en' }],
    reviewWords: ['tov'],
    win: 'Left, right, go. You already read three Khmer words. Most robots cannot do that.',
    aiLog: {
      title: 'SEQUENCE',
      body: 'Swap two commands and BYTE ends up somewhere else. Order is part of the program.',
    },
  },
  {
    id: 3,
    title: 'ZAP IT',
    concept: 'ACTIONS',
    tagline: 'Clear the way.',
    talk: 'Red things ahead! Those are Glitches. They eat signals. I found a laser in my arm, so use ZAP before you MOVE!',
    story: 'The Glitches do not want PIXEL\'s message to get through.',
    mission: 'ZAP both Glitches and reach the EXIT.',
    briefing: ['ZAP hits the first Glitch up to 3 tiles ahead.', 'BYTE has to face a Glitch to hit it.'],
    newCommands: ['zap'],
    commands: ['move', 'left', 'right', 'zap'],
    par: 8,
    map: [
      '######',
      '#SX1a#',
      '####X#',
      '####E#',
      '######',
    ],
    cores: ['bahn'],
    gates: [{ word: 'chhveng', mode: 'en2km' }],
    reviewWords: ['chhveng'],
    win: 'Did you SEE that? Two Glitches gone. PIXEL\'s signal is louder now.',
    aiLog: {
      title: 'ACTIONS',
      body: 'Moving, turning and zapping change the world. The program has to plan for the world it will find.',
    },
  },
  {
    id: 4,
    title: 'LONG ROAD',
    concept: 'LOOPS',
    tagline: 'Work less. Go further.',
    talk: 'Ugh, ten tiles. Please do not click MOVE ten times. Put one MOVE inside a REPEAT and set the number!',
    story: 'The signal comes from the far side of the riverside road.',
    mission: 'Reach the EXIT with 5 blocks or fewer.',
    briefing: ['Count the tiles to the corner. That is your REPEAT number.', 'EXIT LOOP puts the next command after the loop.'],
    newCommands: ['repeat'],
    commands: ['move', 'left', 'right', 'zap', 'repeat'],
    par: 5,
    map: [
      '##########',
      '#S..1...a#',
      '########.#',
      '########.#',
      '########E#',
      '##########',
    ],
    cores: ['leun'],
    gates: [{ word: 'bahn', mode: 'km2en' }],
    reviewWords: ['bahn'],
    win: 'Ten tiles, five blocks. That is the trick real coders use every day.',
    aiLog: {
      title: 'LOOPS',
      body: 'A loop repeats steps without rewriting them. An AI model repeats small calculations billions of times.',
    },
  },
  {
    id: 5,
    title: 'STAIRWAY',
    concept: 'PATTERNS',
    tagline: 'Find what repeats.',
    talk: 'Stairs! Every step is the same dance: go, turn, go, turn. Work out one step, then REPEAT it.',
    story: 'The first word of PIXEL\'s message is hidden on these stairs.',
    mission: 'Put a whole pattern inside one REPEAT and climb down to the EXIT.',
    briefing: ['One loop can hold many commands.', 'Blue firewalls ask a maths question.'],
    newCommands: [],
    commands: ['move', 'left', 'right', 'zap', 'repeat'],
    par: 5,
    map: [
      '#######',
      '#S.####',
      '##1.###',
      '###ab##',
      '####2.#',
      '#####E#',
      '#######',
    ],
    cores: ['baek', 'leak'],
    gates: [
      { word: 'leun', mode: 'en2km' },
      { type: 'math', problem: 'stairs_pattern' },
    ],
    reviewWords: ['leun'],
    win: 'We have a word! បើក means OPEN. Open what? Three more words to find.',
    aiLog: {
      title: 'PATTERNS',
      body: 'Once you find the part that repeats, a big problem becomes a small one. AI is very good at spotting patterns too.',
    },
  },
  {
    id: 6,
    title: 'GLITCH NEST',
    concept: 'COMBINE',
    tagline: 'Loop the laser.',
    talk: 'Three Glitches in a row, evenly spaced. Same trick as the stairs, but this time with lasers!',
    story: 'This many Glitches in one place means we are close to something.',
    mission: 'Clear three Glitches with one loop, then turn and reach the EXIT.',
    briefing: ['Look at the first two tiles. Does the same thing happen again?'],
    newCommands: [],
    commands: ['move', 'left', 'right', 'zap', 'repeat'],
    par: 7,
    map: [
      '#########',
      '#SX1XaX2#',
      '#######b#',
      '#######E#',
      '#########',
    ],
    cores: ['bok', 'dok'],
    gates: [
      { word: 'baek', mode: 'km2en' },
      { type: 'math', problem: 'loop_equation' },
    ],
    reviewWords: ['baek'],
    win: 'Pew. Pew. Pew. One loop, three Glitches. I am keeping that move.',
    aiLog: {
      title: 'COMBINING IDEAS',
      body: 'You mixed a loop with an action. Big programs are small ideas snapped together.',
    },
  },
  {
    id: 7,
    title: 'BUG HUNT',
    concept: 'DEBUGGING',
    tagline: 'Read it. Fix it.',
    talk: 'My head feels fuzzy. A Glitch scrambled my program! There are 2 bugs in it. Press RUN and watch where I go wrong.',
    story: 'The Glitches cannot stop you, so they went for BYTE\'s memory.',
    mission: 'Find and fix the 2 bugs in the loaded program.',
    briefing: ['Remove a block with X. The next command goes in the same spot.', 'Change one thing, then run again.'],
    newCommands: [],
    commands: ['move', 'left', 'right', 'zap', 'repeat'],
    par: 8,
    map: [
      '#######',
      '#Eb2..#',
      '#####a#',
      '#####.#',
      '#S.1..#',
      '#######',
    ],
    cores: ['kode', 'robot'],
    gates: [
      { word: 'leak', mode: 'km2en' },
      { type: 'read', problem: 'read_order' },
    ],
    reviewWords: ['leak'],
    win: 'My head is clear again. Thank you. And we found the second word: មនុស្សយន្ត. ROBOT. Is PIXEL talking about me?',
    aiLog: {
      title: 'DEBUGGING',
      body: 'Every coder writes bugs. Good coders watch what really happens, change one thing, and test again.',
    },
  },
  {
    id: 8,
    title: 'BLACKOUT',
    concept: 'CONDITIONALS',
    tagline: 'Sense. Decide.',
    talk: 'Lights out! Do not count tiles this time. Let me feel the walls: IF there is a wall ahead, turn. ELSE, move.',
    story: 'You will not always have a map. BYTE needs to decide for himself.',
    mission: 'Fill in the IF block so BYTE finds his own way through the spiral.',
    briefing: ['Every corner in this spiral turns the same way.', 'THEN runs if there is a wall. ELSE runs if there is not.'],
    newCommands: ['if_wall'],
    commands: ['move', 'left', 'right', 'zap', 'repeat', 'if_wall'],
    par: 4,
    map: [
      '#########',
      '#S.1....#',
      '#######.#',
      '#.a.E##.#',
      '#.#####2#',
      '#b......#',
      '#########',
    ],
    cores: ['khlang', 'chhlat'],
    gates: [
      { word: 'robot', mode: 'en2km' },
      { type: 'read', problem: 'read_otherwise' },
    ],
    reviewWords: ['robot'],
    win: 'I did that by myself! Well, with your four blocks. Third word: ឆ្លាត. SMART. One word left.',
    aiLog: {
      title: 'CONDITIONALS',
      body: 'IF / ELSE lets a program react to things you did not plan for. That is the first step to a robot that acts on its own.',
    },
  },
  {
    id: 9,
    title: 'DEEP SIGNAL',
    concept: 'AGENTS',
    tagline: 'See it. Handle it.',
    talk: 'I loaded your wall trick from the last sector. But there are Glitches in this one, and I walk straight into them. Teach me what to do!',
    story: 'PIXEL\'s signal is right below the Glitch nest. So is something much bigger.',
    mission: 'Upgrade the program so BYTE also handles Glitches.',
    briefing: ['Click LOOP BODY, then add IF GLITCH AHEAD.', 'Only THEN needs a command. ELSE can stay empty.'],
    newCommands: ['if_glitch'],
    commands: ['move', 'left', 'right', 'zap', 'repeat', 'if_wall', 'if_glitch'],
    par: 6,
    map: [
      '###########',
      '#S1.a..X..#',
      '#########.#',
      '##......#.#',
      '##c####.#.#',
      '##.#E...#.#',
      '##.######.#',
      '##..b.2X..#',
      '###########',
    ],
    cores: ['thameakpol', 'chneah'],
    gates: [
      { word: 'chhlat', mode: 'km2en' },
      { type: 'math', problem: 'laser_order' },
      { word: 'kode', mode: 'en2km' },
    ],
    reviewWords: ['chhlat', 'kode'],
    win: 'Walls, Glitches, corners: I handle them all now. Good. Because something huge just woke up.',
    aiLog: {
      title: 'AGENTS',
      body: 'Sense, decide, act, repeat. That loop is the heart of game bots, robot vacuums and AI agents.',
    },
  },
  {
    id: 10,
    title: 'GLITCH PRIME',
    concept: 'BOSS',
    tagline: 'Everything you know.',
    talk: 'That is GLITCH PRIME. It takes 3 hits! First the stairs, then the dark tunnel. You know how to do both. I trust you.',
    story: 'Behind Glitch Prime is a door. PIXEL is on the other side.',
    mission: 'Collect all 4 words of the message, beat Glitch Prime, and reach the EXIT.',
    briefing: ['Two parts: a pattern loop, then a sensing loop.', 'Firing once and walking on will not work here. When is it safe to move?'],
    newCommands: [],
    commands: ['move', 'left', 'right', 'zap', 'repeat', 'if_wall', 'if_glitch'],
    par: 11,
    map: [
      '##########',
      '#S1#######',
      '##..######',
      '###a.#####',
      '####2..X.#',
      '#.BE####b#',
      '#.######.#',
      '#c.4X.3..#',
      '##########',
    ],
    cores: ['robot', 'chhlat', 'baek', 'tvear'],
    gates: [
      { word: 'chneah', mode: 'en2km' },
      { type: 'math', problem: 'robots_ratio' },
      { type: 'read', problem: 'pixel_message' },
    ],
    reviewWords: ['chneah'],
    win: 'The door is opening. There are stairs going down, and lights. And... another set of footprints. PIXEL is not alone.',
    aiLog: {
      title: 'BUILD, TEST, FIX',
      body: 'You split a big problem into two small ones and tested each part. That is how real software gets built.',
    },
  },
];

// PIXEL's message, in Khmer word order. Describing words come after the noun:
// "robot smart open door" = "The smart robot opens the door."
export const MESSAGE = {
  words: ['robot', 'chhlat', 'baek', 'tvear'],
  en: 'The smart robot opens the door.',
};

export const LEVEL_COUNT = LEVELS.length;

export function sectorNumber(id) {
  return String(id).padStart(2, '0');
}

export function getLevel(id) {
  const level = LEVELS.find((item) => item.id === Number(id));
  if (!level) throw new Error(`Unknown level: ${id}`);
  return level;
}

const move = () => ({ type: 'move' });

export const START_PROGRAMS = {
  // Two bugs: the first turn goes the wrong way, and the last loop is one short.
  7: [
    { type: 'repeat', times: 4, body: [move()] },
    { type: 'right' },
    { type: 'repeat', times: 3, body: [move()] },
    { type: 'left' },
    { type: 'repeat', times: 3, body: [move()] },
  ],
  // An IF block with both answers left blank.
  8: [
    { type: 'repeat', times: 30, body: [{ type: 'if', cond: 'wall_ahead', then: [], else: [] }] },
  ],
  // The Sector 8 answer, which is not enough here.
  9: [
    {
      type: 'repeat',
      times: 45,
      body: [{ type: 'if', cond: 'wall_ahead', then: [{ type: 'right' }], else: [move()] }],
    },
  ],
};
