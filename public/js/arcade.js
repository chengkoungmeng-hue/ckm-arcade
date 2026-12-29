// CKM Arcade launcher: filters, search, favourites, recents and keyboard navigation.
import { CATEGORIES, CATEGORY_ORDER, GAMES, STRINGS } from './arcade-data.js';

const STORAGE = {
  favs: 'arcade:favs',
  recent: 'arcade:recent',
};

const ICONS = {
  bot: '<rect x="10" y="16" width="28" height="20" rx="5"/><path d="M24 10v6M18 11h12"/><circle cx="18" cy="25" r="2.2" fill="currentColor" stroke="none"/><circle cx="30" cy="25" r="2.2" fill="currentColor" stroke="none"/><path d="M18 31h12"/>',
  marble: '<path d="M8 9c9 0 8 9 17 9s9 9 15 14"/><circle cx="35" cy="13" r="5"/>',
  storm: '<path d="M31 5l-5 10h5l-3 8 8-11h-5l3-7z"/><path d="M10 27h21l-3 7H14z"/><path d="M17 27v-6h8v6"/><path d="M6 41c4-4 8-4 12 0s8 4 12 0 8-4 12 0"/>',
  blocks: '<rect x="8" y="26" width="14" height="14" rx="2"/><rect x="26" y="26" width="14" height="14" rx="2"/><rect x="17" y="8" width="14" height="14" rx="2"/>',
  football: '<circle cx="24" cy="24" r="16"/><path d="m24 15 6 4-2 7h-8l-2-7z"/><path d="m18 19-7-1M30 19l7-1M20 33l-4 5M28 33l4 5"/>',
  dna: '<path d="M15 7c0 8 18 8 18 16s-18 8-18 16"/><path d="M33 7c0 8-18 8-18 16s18 8 18 16"/><path d="M17 13h14M16 21h16M16 27h16M17 35h14"/>',
  brain: '<circle cx="10" cy="24" r="4"/><circle cx="24" cy="12" r="4"/><circle cx="24" cy="36" r="4"/><circle cx="38" cy="24" r="4"/><path d="m13 22 8-7M13 26l8 7M27 15l8 6M27 33l8-6"/>',
  cube: '<path d="M24 6 40 15v18L24 42 8 33V15z"/><path d="M8 15l16 9 16-9M24 24v18"/>',
  elevator: '<rect x="13" y="9" width="22" height="30" rx="2"/><path d="M24 14v20"/><path d="m19 20 2.5-3 2.5 3M24 28l2.5 3 2.5-3"/>',
  frog: '<circle cx="15" cy="15" r="5"/><circle cx="33" cy="15" r="5"/><path d="M10 28c0-9 6-13 14-13s14 4 14 13c0 6-6 9-14 9s-14-3-14-9z"/><path d="M18 30c3 3 9 3 12 0"/>',
  carrot: '<path d="M24 18 15 40l9-4 9 4z"/><path d="M24 18c-5-6-10-4-11-7 1 5 4 7 8 8M24 18c1-7 6-9 6-13 2 5 0 9-2 12M24 18c1-6-2-10 0-13 3 4 4 8 2 12"/>',
  plate: '<circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="8"/><path d="M6 12v8M10 12v8M8 20v16"/>',
  meteor: '<circle cx="31" cy="17" r="6"/><path d="M27 22 8 40M33 23 20 40M22 13 7 27"/>',
  keyboard: '<rect x="6" y="13" width="36" height="22" rx="4"/><path d="M12 20h2M18 20h2M24 20h2M30 20h2M36 20h1M12 26h2M18 26h2M24 26h2M30 26h2M36 26h1M15 31h18"/>',
  tile: '<rect x="7" y="7" width="15" height="15" rx="3"/><rect x="26" y="7" width="15" height="15" rx="3"/><rect x="7" y="26" width="15" height="15" rx="3"/><rect x="26" y="26" width="15" height="15" rx="3"/>',
  hex: '<path d="M24 5 40 14v20L24 43 8 34V14z"/><path d="M24 14 33 19v10l-9 5-9-5V19z"/>',
  ghost: '<path d="M10 38V22a14 14 0 0 1 28 0v16l-4.5-4-5 4-4.5-4-4.5 4-5-4z"/><circle cx="18" cy="22" r="2" fill="currentColor" stroke="none"/><circle cx="30" cy="22" r="2" fill="currentColor" stroke="none"/>',
  tetris: '<rect x="7" y="27" width="11" height="11" rx="2"/><rect x="19" y="27" width="11" height="11" rx="2"/><rect x="31" y="27" width="11" height="11" rx="2"/><rect x="19" y="15" width="11" height="11" rx="2"/>',
  khmer: '<rect x="8" y="9" width="32" height="30" rx="5"/><path d="M17 19c3-4 9-4 11 0s-1 7-5 7c5 0 8 3 7 7M30 19h2M28 34h4"/>',
  tower: '<path d="M13 40V17h5v5h4v-5h4v5h4v-5h5v23z"/><path d="M20 40V31a4 4 0 0 1 8 0v9M8 40h32"/>',
};

const STAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.8 6.6 19.6l1.1-6L3.2 9.4l6.1-.8z"/></svg>';
const ARROW = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const el = {
  grid: document.getElementById('grid'),
  empty: document.getElementById('empty'),
  filters: document.getElementById('filters'),
  search: document.getElementById('search'),
  randomBtn: document.getElementById('randomBtn'),
  continueBtn: document.getElementById('continueBtn'),
  continueTitle: document.getElementById('continueTitle'),
  gameCount: document.getElementById('gameCount'),
  resultCount: document.getElementById('resultCount'),
  creditsList: document.getElementById('creditsList'),
  resetFilters: document.getElementById('resetFilters'),
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable (private mode); the hub still works without persistence.
  }
}

const state = {
  category: 'all',
  query: '',
  favs: new Set(Array.isArray(readStorage(STORAGE.favs, [])) ? readStorage(STORAGE.favs, []) : []),
  recent: Array.isArray(readStorage(STORAGE.recent, [])) ? readStorage(STORAGE.recent, []) : [],
};

function t(key) {
  return STRINGS[key]?.en || key;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function iconSvg(key) {
  const body = ICONS[key] || ICONS.tile;
  return `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">${body}</svg>`;
}

function categoryLabel(key) {
  return CATEGORIES[key]?.en || key;
}

function modeLabel(game) {
  return game.mode === 'both' ? t('modeBoth') : t('modeDesktop');
}

function getGame(id) {
  return GAMES.find((game) => game.id === id) || null;
}

function recordRecent(id) {
  const next = [id, ...state.recent.filter((item) => item !== id)].slice(0, 8);
  state.recent = next;
  writeStorage(STORAGE.recent, next);
}

function filteredGames() {
  const query = state.query.trim().toLowerCase();
  return GAMES.filter((game) => {
    if (state.category !== 'all' && !game.categories.includes(state.category)) return false;
    if (!query) return true;
    const haystack = [
      game.title,
      game.desc.en,
      game.license,
      ...game.categories.map((key) => categoryLabel(key)),
    ]
      .join(' ')
      .toLowerCase();
    return query.split(/\s+/).every((word) => haystack.includes(word));
  });
}

function updateContinue() {
  const last = getGame(state.recent[0]);
  if (!last) {
    el.continueBtn.hidden = true;
    return;
  }
  el.continueBtn.hidden = false;
  el.continueBtn.href = last.path;
  el.continueBtn.dataset.play = last.id;
  el.continueTitle.textContent = last.title;
}

function renderChips() {
  const chips = [{ key: 'all', label: t('all'), count: GAMES.length }];
  for (const key of CATEGORY_ORDER) {
    const count = GAMES.filter((game) => game.categories.includes(key)).length;
    if (count > 0) chips.push({ key, label: categoryLabel(key), count });
  }
  el.filters.innerHTML = chips
    .map((chip) => {
      const active = chip.key === state.category;
      return `<button type="button" class="filter-chip${active ? ' is-active' : ''}" data-cat="${chip.key}" aria-pressed="${active}">${escapeHtml(chip.label)} <span class="chip-count">${chip.count}</span></button>`;
    })
    .join('');
}

function cardHtml(game) {
  const isFav = state.favs.has(game.id);
  return `
    <article class="game-card accent-${game.accent}" data-id="${game.id}">
      <a class="card-link" href="${game.path}" data-play="${game.id}">
        <div class="card-art">
          <span class="card-icon">${iconSvg(game.icon)}</span>
          ${game.featured ? `<span class="card-featured">${escapeHtml(t('featured'))}</span>` : ''}
        </div>
        <div class="card-body">
          <div class="card-meta">
            <span class="meta-chip">${escapeHtml(categoryLabel(game.categories[0]))}</span>
            <span class="meta-chip meta-mode">${escapeHtml(modeLabel(game))}</span>
          </div>
          <h3 class="card-title">${escapeHtml(game.title)}</h3>
          <p class="card-desc">${escapeHtml(game.desc.en)}</p>
          <div class="card-foot">
            <span class="card-license">${escapeHtml(game.homegrown ? t('homegrown') : game.license)}</span>
            <span class="card-play">${escapeHtml(t('play'))}${ARROW}</span>
          </div>
        </div>
      </a>
      <button type="button" class="fav-btn${isFav ? ' is-active' : ''}" data-fav="${game.id}" aria-pressed="${isFav}" aria-label="${escapeHtml(isFav ? t('removeFavorite') : t('addFavorite'))}">${STAR}</button>
    </article>`;
}

function renderGrid() {
  const games = filteredGames();
  el.grid.innerHTML = games.map(cardHtml).join('');
  el.empty.hidden = games.length > 0;
  el.resultCount.textContent = `${games.length} / ${GAMES.length}`;
}

function renderCredits() {
  const frag = document.createDocumentFragment();
  for (const game of GAMES) {
    const li = document.createElement('li');
    li.className = 'credit-item';

    const name = document.createElement('a');
    name.className = 'credit-name';
    name.href = game.path;
    name.textContent = game.title;
    name.dataset.play = game.id;
    li.appendChild(name);

    const meta = document.createElement('span');
    meta.className = 'credit-meta';
    meta.textContent = game.homegrown ? t('homegrown') : game.license;
    li.appendChild(meta);

    const links = document.createElement('span');
    links.className = 'credit-links';
    if (game.source) {
      const source = document.createElement('a');
      source.href = game.source;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      source.textContent = t('source');
      links.appendChild(source);
    }
    if (game.licensePath) {
      const lic = document.createElement('a');
      lic.href = game.licensePath;
      lic.textContent = 'LICENSE';
      links.appendChild(lic);
    }
    if (game.noticePath) {
      const notice = document.createElement('a');
      notice.href = game.noticePath;
      notice.textContent = 'NOTICE';
      links.appendChild(notice);
    }
    if (links.childElementCount) li.appendChild(links);
    frag.appendChild(li);
  }
  el.creditsList.replaceChildren(frag);
}

function renderAll() {
  renderChips();
  renderGrid();
  renderCredits();
}

function toggleFavorite(id) {
  if (state.favs.has(id)) state.favs.delete(id);
  else state.favs.add(id);
  writeStorage(STORAGE.favs, Array.from(state.favs));
  const btn = el.grid.querySelector(`.fav-btn[data-fav="${id}"]`);
  if (btn) {
    const active = state.favs.has(id);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.setAttribute('aria-label', active ? t('removeFavorite') : t('addFavorite'));
  }
}

function goTo(game) {
  if (!game) return;
  recordRecent(game.id);
  window.location.href = game.path;
}

function playRandom() {
  const pool = filteredGames();
  const list = pool.length ? pool : GAMES;
  goTo(list[Math.floor(Math.random() * list.length)]);
}

function moveCardFocus(currentLink, key) {
  const links = Array.from(el.grid.querySelectorAll('.card-link'));
  if (!links.length) return;
  const index = links.indexOf(currentLink);
  if (key === 'Home' || key === 'End') {
    const target = key === 'Home' ? links[0] : links[links.length - 1];
    target.focus();
    return;
  }
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    const next = index + (key === 'ArrowRight' ? 1 : -1);
    if (next >= 0 && next < links.length) links[next].focus();
    return;
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const rect = currentLink.getBoundingClientRect();
    const direction = key === 'ArrowDown' ? 1 : -1;
    const candidates = links
      .map((link) => ({ link, box: link.getBoundingClientRect() }))
      .filter(({ box }) => (direction > 0 ? box.top > rect.top + 4 : box.top < rect.top - 4));
    if (!candidates.length) return;
    const rows = new Map();
    for (const item of candidates) {
      const rowKey = Math.round(item.box.top);
      if (!rows.has(rowKey)) rows.set(rowKey, []);
      rows.get(rowKey).push(item);
    }
    const rowKeys = Array.from(rows.keys()).sort((a, b) => (direction > 0 ? a - b : b - a));
    const row = rows.get(rowKeys[0]);
    row.sort((a, b) => Math.abs(a.box.left - rect.left) - Math.abs(b.box.left - rect.left));
    row[0].link.focus();
  }
}

el.filters.addEventListener('click', (event) => {
  const chip = event.target.closest('.filter-chip');
  if (!chip) return;
  const next = chip.dataset.cat;
  state.category = next === 'all' ? 'all' : next;
  renderChips();
  renderGrid();
});

el.search.addEventListener('input', () => {
  state.query = el.search.value;
  renderGrid();
});

el.search.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && el.search.value) {
    event.preventDefault();
    el.search.value = '';
    state.query = '';
    renderGrid();
  }
});

el.grid.addEventListener('click', (event) => {
  const fav = event.target.closest('.fav-btn');
  if (fav) {
    event.preventDefault();
    toggleFavorite(fav.dataset.fav);
    return;
  }
  const link = event.target.closest('[data-play]');
  if (link) recordRecent(link.dataset.play);
});

el.grid.addEventListener('keydown', (event) => {
  const link = event.target.closest('.card-link');
  if (!link) return;
  if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    moveCardFocus(link, event.key);
  }
});

el.creditsList.addEventListener('click', (event) => {
  const link = event.target.closest('[data-play]');
  if (link) recordRecent(link.dataset.play);
});

el.continueBtn.addEventListener('click', () => {
  recordRecent(state.recent[0]);
});

el.randomBtn.addEventListener('click', playRandom);

el.resetFilters.addEventListener('click', () => {
  state.category = 'all';
  state.query = '';
  el.search.value = '';
  renderChips();
  renderGrid();
});

document.addEventListener('keydown', (event) => {
  const target = event.target;
  const typing = target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === '/' && !typing) {
    event.preventDefault();
    el.search.focus();
  } else if ((event.key === 'r' || event.key === 'R') && !typing) {
    event.preventDefault();
    playRandom();
  }
});

el.gameCount.textContent = String(GAMES.length);
updateContinue();
renderAll();
