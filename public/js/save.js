// Progress persistence: localStorage plus a portable "Save Code" with a checksum.
// The save code contains no personal data except an optional nickname.

import { SKIN_IDS } from './skins.js';

export const SAVE_KEY = 'wordcore.save.v1';
export const SAVE_PREFIX = 'WC1-';
export const SAVE_VERSION = 1;
export const NAME_MAX = 16;

// Bumped when sectors are renumbered. Stars from another campaign describe
// different maps, so they are dropped on load; words, name and settings are kept.
export const CAMPAIGN = 2;
export const MAX_SPEED = 3;

const LEVEL_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function randomId() {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function defaultSave() {
  const now = Date.now();
  return {
    v: SAVE_VERSION,
    campaign: CAMPAIGN,
    playerId: randomId(),
    name: '',
    skin: SKIN_IDS[0],
    progress: {},
    words: {},
    settings: { sound: true, codeMode: false, showKhmerOnBlocks: true, speed: 1 },
    updatedAt: now,
  };
}

export function sanitizeName(raw) {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, NAME_MAX)
    .trim();
  return cleaned.length >= 2 ? cleaned : '';
}

function clampInt(value, min, max, fallback = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.round(number)));
}

export function normalizeSave(input) {
  const base = defaultSave();
  if (!input || typeof input !== 'object') return base;
  const save = base;
  if (typeof input.playerId === 'string' && /^[a-f0-9]{8,32}$/i.test(input.playerId)) {
    save.playerId = input.playerId.toLowerCase();
  }
  save.name = sanitizeName(input.name);
  if (SKIN_IDS.includes(input.skin)) save.skin = input.skin;
  const now = clampInt(input.updatedAt, 0, 8640000000000, Date.now());
  save.updatedAt = now;

  if (input.campaign === CAMPAIGN && input.progress && typeof input.progress === 'object') {
    for (const levelId of LEVEL_IDS) {
      const raw = input.progress[levelId] || input.progress[String(levelId)];
      if (!raw || typeof raw !== 'object' || !raw.completed) continue;
      save.progress[levelId] = {
        completed: true,
        stars: clampInt(raw.stars, 0, 3, 1),
        bestBlocks: raw.bestBlocks == null ? null : clampInt(raw.bestBlocks, 0, 9999, null),
        bestTimeMs: raw.bestTimeMs == null ? null : clampInt(raw.bestTimeMs, 0, 86400000, null),
      };
    }
  }
  if (input.words && typeof input.words === 'object') {
    for (const [wordId, raw] of Object.entries(input.words)) {
      if (!raw || typeof raw !== 'object') continue;
      if (!/^[a-z_]+$/i.test(wordId)) continue;
      const stats = {
        seen: clampInt(raw.seen, 0, 9999, 0),
        correct: clampInt(raw.correct, 0, 9999, 0),
        wrong: clampInt(raw.wrong, 0, 9999, 0),
      };
      if (stats.seen || stats.correct || stats.wrong) save.words[wordId] = stats;
    }
  }
  if (input.settings && typeof input.settings === 'object') {
    save.settings = {
      sound: input.settings.sound !== false,
      codeMode: input.settings.codeMode === true,
      showKhmerOnBlocks: input.settings.showKhmerOnBlocks !== false,
      speed: clampInt(input.settings.speed, 1, MAX_SPEED, 1),
    };
  }
  return save;
}

export function loadSave(storage) {
  try {
    const raw = storage && storage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return normalizeSave(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

export function saveToStorage(storage, save) {
  try {
    save.updatedAt = Date.now();
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function wordStats(save, wordId) {
  if (!save.words[wordId]) save.words[wordId] = { seen: 0, correct: 0, wrong: 0 };
  return save.words[wordId];
}

export function recordWordSeen(save, wordId) {
  wordStats(save, wordId).seen += 1;
}

export function recordWordAnswer(save, wordId, correct) {
  const stats = wordStats(save, wordId);
  if (correct) stats.correct += 1;
  else stats.wrong += 1;
}

export function recordLevelResult(save, levelId, result) {
  const previous = save.progress[levelId];
  const next = {
    completed: true,
    stars: clampInt(result.stars, 0, 3, 1),
    bestBlocks: clampInt(result.blocks, 0, 9999, null),
    bestTimeMs: result.timeMs == null ? null : clampInt(result.timeMs, 0, 86400000, null),
  };
  if (previous && previous.completed) {
    next.stars = Math.max(previous.stars, next.stars);
    if (previous.bestBlocks != null) next.bestBlocks = Math.min(previous.bestBlocks, next.bestBlocks ?? previous.bestBlocks);
    if (previous.bestTimeMs != null && next.bestTimeMs != null) next.bestTimeMs = Math.min(previous.bestTimeMs, next.bestTimeMs);
    if (next.bestTimeMs == null && previous.bestTimeMs != null) next.bestTimeMs = previous.bestTimeMs;
  }
  save.progress[levelId] = next;
  return save;
}

export function isLevelUnlocked(save, levelId) {
  if (levelId <= 1) return true;
  const previous = save.progress[levelId - 1];
  return Boolean(previous && previous.completed);
}

export function levelProgress(save, levelId) {
  return save.progress[levelId] || null;
}

export function totalStars(save) {
  return LEVEL_IDS.reduce((sum, id) => sum + (save.progress[id]?.stars || 0), 0);
}

export function completedCount(save) {
  return LEVEL_IDS.filter((id) => save.progress[id]?.completed).length;
}

function checksum(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0').slice(0, 6);
}

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded) {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  let bytes;
  if (typeof atob === 'function') {
    const binary = atob(padded);
    bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } else {
    bytes = new Uint8Array(Buffer.from(padded, 'base64'));
  }
  return new TextDecoder().decode(bytes);
}

export function exportSaveCode(save) {
  const payload = {
    v: SAVE_VERSION,
    c: CAMPAIGN,
    i: save.playerId,
    n: save.name || '',
    k: save.skin,
    p: {},
    w: {},
    s: {
      snd: save.settings.sound ? 1 : 0,
      cd: save.settings.codeMode ? 1 : 0,
      km: save.settings.showKhmerOnBlocks ? 1 : 0,
    },
    t: save.updatedAt || Date.now(),
  };
  for (const levelId of LEVEL_IDS) {
    const item = save.progress[levelId];
    if (!item || !item.completed) continue;
    payload.p[levelId] = [
      item.stars || 1,
      item.bestBlocks ?? 0,
      item.bestTimeMs ?? 0,
    ];
  }
  for (const [wordId, stats] of Object.entries(save.words)) {
    if (!stats.seen && !stats.correct && !stats.wrong) continue;
    payload.w[wordId] = [stats.seen || 0, stats.correct || 0, stats.wrong || 0];
  }
  const body = toBase64Url(JSON.stringify(payload));
  return `${SAVE_PREFIX}${body}.${checksum(body)}`;
}

export function decodeSaveCode(code) {
  const raw = String(code ?? '').trim();
  if (!raw.startsWith(SAVE_PREFIX)) return { save: null, error: 'That code does not start with WC1-.' };
  const inner = raw.slice(SAVE_PREFIX.length);
  const dot = inner.lastIndexOf('.');
  if (dot < 1) return { save: null, error: 'The save code is missing its check digits.' };
  const body = inner.slice(0, dot);
  const check = inner.slice(dot + 1);
  if (checksum(body) !== check) return { save: null, error: 'The save code is damaged or incomplete. Copy it again.' };
  let payload;
  try {
    payload = JSON.parse(fromBase64Url(body));
  } catch {
    return { save: null, error: 'The save code could not be read.' };
  }
  if (!payload || payload.v !== SAVE_VERSION) return { save: null, error: 'This save code is from a different version.' };
  const save = defaultSave();
  save.playerId = typeof payload.i === 'string' && /^[a-f0-9]{8,32}$/i.test(payload.i) ? payload.i.toLowerCase() : save.playerId;
  save.name = sanitizeName(payload.n);
  if (SKIN_IDS.includes(payload.k)) save.skin = payload.k;
  save.updatedAt = clampInt(payload.t, 0, 8640000000000, Date.now());
  if (payload.c === CAMPAIGN && payload.p && typeof payload.p === 'object') {
    for (const levelId of LEVEL_IDS) {
      const arr = payload.p[levelId] ?? payload.p[String(levelId)];
      if (!Array.isArray(arr)) continue;
      save.progress[levelId] = {
        completed: true,
        stars: clampInt(arr[0], 0, 3, 1),
        bestBlocks: clampInt(arr[1], 0, 9999, null),
        bestTimeMs: clampInt(arr[2], 0, 86400000, null),
      };
    }
  }
  if (payload.w && typeof payload.w === 'object') {
    for (const [wordId, arr] of Object.entries(payload.w)) {
      if (!Array.isArray(arr) || !/^[a-z_]+$/i.test(wordId)) continue;
      save.words[wordId] = {
        seen: clampInt(arr[0], 0, 9999, 0),
        correct: clampInt(arr[1], 0, 9999, 0),
        wrong: clampInt(arr[2], 0, 9999, 0),
      };
    }
  }
  if (payload.s && typeof payload.s === 'object') {
    save.settings = {
      sound: Number(payload.s.snd) !== 0,
      codeMode: Number(payload.s.cd) === 1,
      showKhmerOnBlocks: Number(payload.s.km) !== 0,
      speed: 1,
    };
  }
  return { save, error: null };
}
