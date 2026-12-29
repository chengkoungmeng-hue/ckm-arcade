# CKM Arcade

**Play now: https://game.ckmkh.com/**

CKM Arcade is a free, self-hosted browser games hub with **no ads, no sign-ups and no tracking**. It collects **20 entries** in one place: 19 open-source browser games (25 playable units, counting Blockly Games' seven mini-games) plus CKM's own **WORDCORE**, alongside the original **CKM Math Lab** learning activities.

Everything runs as static HTML/CSS/JavaScript on a Cloudflare Worker, with optional D1 leaderboards for WORDCORE. Third-party games are self-hosted with ads, trackers and external fonts removed; every game keeps its own `LICENSE` and `NOTICE.txt`.

## Play

| Entry | URL | What it is |
| --- | --- | --- |
| CKM Arcade hub | https://game.ckmkh.com/ | Search, categories, favourites, recently played, random game, Continue |
| WORDCORE | https://game.ckmkh.com/wordcore/ | CKM original: 10-sector coding puzzle with Khmer, English and maths gates |
| CKM Math Lab | https://game.ckmkh.com/math-sims/ | CKM original: 6 interactive maths labs, 30-question challenge, endless practice |
| Storm Passage | https://game.ckmkh.com/games/storm-passage/ | 3D WebGL 2 storm-boat driving with lightning, whales and rogue waves |
| All games | https://game.ckmkh.com/ | 18 more open-source games under `/games/<id>/` |

### CKM originals

- **WORDCORE** — Program BYTE the robot with blocks or a small code DSL, collect 16 Khmer words, answer English and maths gates, unlock 9 robot looks and beat Glitch Prime. Progress is saved in `localStorage` with portable `WC1-...` save codes and an optional leaderboard (`/api/leaderboard`, D1-backed).
- **CKM Math Lab** — Six original interactive labs (Fraction Bars, Number Line Jump, Ratio Mixer, Area Model Algebra, Balance Scale, Line Explorer), a 30-question challenge with explanations and teacher answer key, and an endless question generator with Streak tracking using custom SVG/HTML and no third-party simulation files.
- **CKM Arcade hub** — English-only launcher with category filters, search, favourites (`arcade:favs`), recent games (`arcade:recent`), Continue, Random game and keyboard shortcuts (`/`, arrow keys, `R`, `Esc`).

### Self-hosted open-source games

- **Coding & blocks (13 units):** Blockly Games (Puzzle, Maze, Bird, Turtle, Movie, Music, Pond), SuperCodingBall (vs computer), Cube Composer, Elevator Saga, Flexbox Froggy, Grid Garden, CSS Diner
- **English typing (2):** Typing Meteor, kdtype
- **Khmer typing (1):** Khmer Typing
- **AI (2):** Darwin's Garage, Neural Network Playground (TensorFlow Playground)
- **Strategy (1):** Tower Defense
- **Physics & 3D (2):** Storm Passage, Marble Machine
- **Arcade & puzzle (4):** 2048, Hextris, Pacman Canvas, Tetris

All games work offline from the same origin with no external requests at runtime. Progress keys are namespaced (`arcade.*`, `pacman-canvas:highscores`, etc.) to avoid clashes on the shared origin.

## Tech stack

- Pure static **HTML/CSS/ES modules** — no framework or runtime npm dependencies
- **Cloudflare Worker** (`src/worker.js`) serving assets and optional `/api/leaderboard` with **D1**
- Local dev server (`scripts/dev-server.mjs`) that mirrors Cloudflare `_headers`/CSP and directory index behaviour
- Tests with Node's built-in test runner: `npm test` (**35 tests** covering game engine, save codes, worker/leaderboard, arcade catalogue, CSP headers, SEO files/social cards, Math Lab data/generator and regression checks)

## Project layout

| Path | Purpose |
| --- | --- |
| `public/index.html`, `public/css/arcade.css`, `public/js/arcade*.js` | CKM Arcade hub |
| `public/wordcore/` | WORDCORE page plus `LICENSE.txt` / `NOTICE.txt` |
| `public/js/` | WORDCORE engine, program parser, levels, save codes, audio, UI |
| `public/math-sims/` | CKM Math Lab page plus `LICENSE.txt` / `NOTICE.txt` |
| `public/js/math-lab*.js` | Math Lab labs, 30 questions and endless generator |
| `public/games/<id>/` | 19 self-hosted open-source games; each has `LICENSE`, `NOTICE.txt` and runtime files |
| `public/css/arcade-back.css`, `public/js/arcade-back.js` | Shared back-to-arcade link (floating pill or inline header mount) |
| `public/assets/fonts/` | Self-hosted shared fonts and OFL license texts |
| `public/_headers` | Global security headers/CSP plus per-game exceptions |
| `public/sitemap.xml`, `public/robots.txt` | Search-engine sitemap (all entry pages) and crawl rules |
| `public/og-image.png`, `public/wordcore/og-image.png`, `public/math-sims/og-image.png` | 1200x630 Open Graph / Twitter card images |
| `public/favicon.svg`, `public/favicon.ico`, `public/favicon-*.png`, `public/apple-touch-icon.png` | Favicon with PNG/ICO/apple-touch-icon fallbacks |
| `src/worker.js`, `migrations/`, `wrangler.jsonc` | Cloudflare Worker, D1 schema and deployment config |
| `scripts/`, `tests/` | Local server, headers parser and test suite |

## Local development

```powershell
# run tests
npm test

# static preview with CSP headers at http://localhost:4173
node scripts/dev-server.mjs

# Worker + API with Wrangler
npx wrangler dev

# deployment dry run
npx wrangler deploy --dry-run
```

Deployment uses `wrangler deploy`; Cloudflare credentials are read from the local environment/`.env` and are not committed. The Worker name and D1 binding are configured in `wrangler.jsonc`.

## Licensing

- **CKM original work** (hub, WORDCORE, CKM Math Lab, Worker, tests and CKM docs): Copyright © 2026 CKM (ckmkh.com). **All rights reserved** under the CKM Original License — see [`LICENSE`](LICENSE), `public/wordcore/LICENSE.txt` and `public/math-sims/LICENSE.txt`. The source is published for transparency; it is not open source and may not be copied, redistributed, hosted or used commercially without written permission.
- **Third-party games**: each remains under its own open-source license (12 MIT, 2 Apache-2.0, 1 BSD-3-Clause, 1 MPL-2.0, 1 GPL-3.0, 1 AGPL-3.0-or-later, 1 CC0-1.0). See [`NOTICE.md`](NOTICE.md) and each game's `LICENSE` / `NOTICE.txt` for source commit and modifications.
- **Fonts**: SIL Open Font License 1.1 / Apache-2.0 license texts are stored beside the font files.

No affiliation with or endorsement by the upstream projects or their brands is implied.
