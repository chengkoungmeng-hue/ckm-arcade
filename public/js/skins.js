// BYTE's looks. Unlocked with stars; purely cosmetic.
// Colours live in styles.css as .skin-<id>, because the CSP blocks inline styles.

const ANTENNA = '<path d="M30 4v10" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="2" r="4" fill="currentColor"/>';

export const SKINS = [
  { id: 'classic', name: 'CLASSIC', stars: 0, art: ANTENNA },
  {
    id: 'krama',
    name: 'KRAMA',
    stars: 3,
    art: `${ANTENNA}<path d="M8 47h44v8H8z" fill="#f4eede"/><path d="M8 47h6v4H8zM20 47h6v4h-6zM32 47h6v4h-6zM44 47h8v4h-8zM14 51h6v4h-6zM26 51h6v4h-6zM38 51h6v4h-6z" fill="#e23d50"/><path d="M40 55h9v8h-9z" fill="#e23d50"/>`,
  },
  {
    id: 'cat',
    name: 'CAT',
    stars: 6,
    art: '<path d="M10 20 13 2l13 13zM50 20 47 2 34 15z" fill="#162447" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/>',
  },
  {
    id: 'lotus',
    name: 'LOTUS',
    stars: 9,
    art: '<path d="M30 14C16 14 12 6 13 2c6 0 12 4 17 12zM30 14c14 0 18-8 17-12-6 0-12 4-17 12z" fill="#ff8fc0"/><path d="M30 14c-7-6-6-14 0-20 6 6 7 14 0 20z" fill="#ffc4de"/>',
  },
  {
    id: 'cap',
    name: 'STREET',
    stars: 13,
    art: '<path d="M10 16C10 4 18-1 30-1s20 5 20 17z" fill="#ff5d7a"/><path d="M36 12h25v5H36z" fill="#c93a57"/>',
  },
  {
    id: 'beats',
    name: 'BEATS',
    stars: 17,
    art: '<path d="M6 32V26C6 8 17 2 30 2s24 6 24 24v6" fill="none" stroke="#f4eede" stroke-width="4.5"/><path d="M1 26h9v18H1zM50 26h9v18h-9z" fill="#9a7bff"/>',
  },
  {
    id: 'ninja',
    name: 'NINJA',
    stars: 21,
    art: '<path d="M9 17h42v7H9z" fill="#ff5d7a"/><path d="M9 18-3 11l3 9-4 6 13-3z" fill="#ff5d7a"/>',
  },
  {
    id: 'crown',
    name: 'ROYAL',
    stars: 25,
    art: '<path d="M12 14V-1l9 7 9-11 9 11 9-7v15z" fill="#ffd28a" stroke="#ffb347" stroke-width="2" stroke-linejoin="round"/><circle cx="30" cy="7" r="2.6" fill="#ff5d7a"/>',
  },
  {
    id: 'prime',
    name: 'PRIME',
    stars: 30,
    art: '<path d="M8 16V4h6v-7h6v13h20V-3h6v7h6v12z" fill="currentColor"/>',
  },
];

export const SKIN_IDS = SKINS.map((skin) => skin.id);

export function getSkin(id) {
  return SKINS.find((skin) => skin.id === id) || SKINS[0];
}

export function unlockedSkins(stars) {
  return SKINS.filter((skin) => skin.stars <= stars);
}

export function newlyUnlocked(before, after) {
  return SKINS.filter((skin) => skin.stars > before && skin.stars <= after);
}

export function nextSkin(stars) {
  return SKINS.find((skin) => skin.stars > stars) || null;
}

export function botSvg(id) {
  const skin = getSkin(id);
  return `<svg class="bot-glyph skin-${skin.id}" viewBox="-6 -9 72 74" aria-hidden="true"><rect x="2" y="28" width="6" height="13" rx="2" fill="#ffb347"/><rect x="52" y="28" width="6" height="13" rx="2" fill="#ffb347"/><rect x="9" y="15" width="42" height="38" rx="8" fill="#162447" stroke="currentColor" stroke-width="3.5"/><rect class="bot-visor" x="17" y="25" width="26" height="15" rx="4" fill="currentColor"/><rect x="21" y="29" width="5" height="7" fill="#0b1226"/><rect x="34" y="29" width="5" height="7" fill="#0b1226"/><path d="M22 46h16" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>${skin.art}</svg>`;
}
