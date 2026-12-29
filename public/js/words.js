// Khmer word bank for WORDCORE. English and Khmer only; no romanization.
// Khmer spelling should be reviewed by a Khmer speaker before a wide public launch.

export const WORDS = {
  tov: {
    id: 'tov',
    km: 'ទៅ',
    en: 'go',
    level: 1,
    example: { km: 'ទៅមុខ', en: 'go forward' },
  },
  chhveng: {
    id: 'chhveng',
    km: 'ឆ្វេង',
    en: 'left',
    level: 2,
    example: { km: 'បត់ឆ្វេង', en: 'turn left' },
  },
  sdam: {
    id: 'sdam',
    km: 'ស្តាំ',
    en: 'right',
    level: 2,
    example: { km: 'បត់ស្តាំ', en: 'turn right' },
  },
  bahn: {
    id: 'bahn',
    km: 'បាញ់',
    en: 'shoot',
    level: 3,
    example: { km: 'បាញ់មនុស្សយន្ត', en: 'shoot the robot' },
  },
  leun: {
    id: 'leun',
    km: 'លឿន',
    en: 'fast',
    level: 4,
    example: { km: 'លឿនណាស់', en: 'very fast' },
  },
  baek: {
    id: 'baek',
    km: 'បើក',
    en: 'open',
    level: 5,
    example: { km: 'បើកទ្វារ', en: 'open the door' },
  },
  kode: {
    id: 'kode',
    km: 'កូដ',
    en: 'code',
    level: 7,
    example: { km: 'សរសេរកូដ', en: 'write code' },
  },
  robot: {
    id: 'robot',
    km: 'មនុស្សយន្ត',
    en: 'robot',
    level: 7,
    example: { km: 'មនុស្សយន្តតូច', en: 'small robot' },
  },
  chneah: {
    id: 'chneah',
    km: 'ឈ្នះ',
    en: 'win',
    level: 9,
    example: { km: 'ឈ្នះហើយ', en: 'won!' },
  },
  leak: {
    id: 'leak',
    km: 'លេខ',
    en: 'number',
    level: 5,
    example: { km: 'លេខប្រាំ', en: 'number five' },
  },
  bok: {
    id: 'bok',
    km: 'បូក',
    en: 'add',
    level: 6,
    example: { km: 'បូកលេខ', en: 'add numbers' },
  },
  dok: {
    id: 'dok',
    km: 'ដក',
    en: 'subtract',
    level: 6,
    example: { km: 'ដកលេខ', en: 'subtract numbers' },
  },
  khlang: {
    id: 'khlang',
    km: 'ខ្លាំង',
    en: 'strong',
    level: 8,
    example: { km: 'ខ្លាំងណាស់', en: 'very strong' },
  },
  chhlat: {
    id: 'chhlat',
    km: 'ឆ្លាត',
    en: 'smart',
    level: 8,
    example: { km: 'ឆ្លាតណាស់', en: 'very smart' },
  },
  thameakpol: {
    id: 'thameakpol',
    km: 'ថាមពល',
    en: 'energy',
    level: 9,
    example: { km: 'មានថាមពល', en: 'have energy' },
  },
  tvear: {
    id: 'tvear',
    km: 'ទ្វារ',
    en: 'door',
    level: 10,
    example: { km: 'បើកទ្វារ', en: 'open the door' },
  },
};

export function getWord(id) {
  const word = WORDS[id];
  if (!word) throw new Error(`Unknown word: ${id}`);
  return word;
}

export function wordsUpToLevel(level) {
  return Object.values(WORDS).filter((word) => word.level <= level);
}

// Mastery buckets used by the Word Bank and the save file.
// locked: not seen yet; seen: met in a core; review: missed at least once;
// learned: answered correctly once; mastered: answered correctly twice.
export function masteryState(wordId, wordStats = {}) {
  const stats = wordStats[wordId] || { seen: 0, correct: 0, wrong: 0 };
  if (stats.correct >= 2) return 'mastered';
  if (stats.correct >= 1 && stats.wrong === 0) return 'mastered';
  if (stats.correct >= 1) return 'learned';
  if (stats.wrong > 0) return 'review';
  if (stats.seen > 0) return 'seen';
  return 'locked';
}
