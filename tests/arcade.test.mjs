import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CATEGORIES, CATEGORY_ORDER, GAMES, STRINGS } from '../public/js/arcade-data.js';
import { LABS, QUESTIONS } from '../public/js/math-lab-data.js';
import { TOPICS, fmt, generateQuestion } from '../public/js/math-lab-generator.js';
import { parseHeaderRules, resolveHeaders } from '../scripts/headers.mjs';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const gamesDir = join(publicDir, 'games');

const TRACKER_PATTERNS = [
  /google-analytics\.com/i,
  /googlesyndication\.com/i,
  /adsbygoogle/i,
  /buysellads\.com/i,
  /googletagmanager\.com/i,
  /connect\.facebook\.net/i,
  /platform\.twitter\.com/i,
  /fonts\.googleapis\.com/i,
  /fonts\.gstatic\.com/i,
  /code\.org\/api\/hour/i,
];

// Dormant third-party SDK code that is never called on the local-play path.
// SuperCodingBall bundles the Webcom client (which embeds the Firebase Analytics SDK)
// behind the lazy-loaded online route; CSP blocks any external calls if that route is opened.
const TRACKER_ALLOWLIST = [/^super-coding-ball\/main-[A-Z0-9]+\.js$/];

const EXTERNAL_RESOURCE_PATTERNS = [
  /<script\b[^>]*\bsrc\s*=\s*["'](?:https?:)?\/\//i,
  /<link\b[^>]*\bhref\s*=\s*["'](?:https?:)?\/\//i,
  /<iframe\b[^>]*\bsrc\s*=\s*["'](?:https?:)?\/\//i,
  /@import\s+(?:url\()?\s*["']?(?:https?:)?\/\//i,
  /url\(\s*["']?(?:https?:)?\/\//i,
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const info = statSync(full);
    if (info.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function isRuntimeFile(file) {
  const rel = relative(gamesDir, file).replace(/\\/g, '/');
  if (/(^|\/)(NOTICE\.txt|THIRD-PARTY\.txt)$/i.test(rel)) return false;
  if (/LICENSE/i.test(rel)) return false;
  if (/\/fonts\/(OFL-|LICENSE-)/i.test(rel)) return false;
  if (/test|spec|docs?\//i.test(rel) && extname(file) !== '.html') return false;
  return ['.html', '.htm', '.css', '.js', '.mjs'].includes(extname(file).toLowerCase());
}

test('arcade catalogue entries are complete and point at local folders', () => {
  assert.ok(GAMES.length >= 15, `expected at least 15 games, got ${GAMES.length}`);
  const ids = new Set();
  for (const category of CATEGORY_ORDER) assert.ok(CATEGORIES[category], `missing category ${category}`);
  const allowedAccents = new Set(['amber', 'cyan', 'jade', 'coral', 'violet', 'brass']);
  for (const game of GAMES) {
    assert.ok(!ids.has(game.id), `duplicate game id ${game.id}`);
    ids.add(game.id);
    assert.match(game.id, /^[a-z0-9-]+$/);
    assert.ok(game.title && game.title.length > 1);
    assert.ok(game.desc.en, `description missing for ${game.id}`);
    assert.equal(game.desc.km, undefined, `hub descriptions are English-only (${game.id})`);
    assert.ok(game.categories.length > 0, `no categories for ${game.id}`);
    for (const cat of game.categories) assert.ok(CATEGORIES[cat], `unknown category ${cat} in ${game.id}`);
    assert.ok(['desktop', 'both'].includes(game.mode));
    assert.ok(allowedAccents.has(game.accent), `bad accent ${game.accent}`);
    assert.ok(STRINGS && game.license);
    if (game.homegrown) {
      assert.equal(game.source, 'https://github.com/chengkoungmeng-hue/ckm-arcade/tree/main/public/wordcore');
      assert.notEqual(game.icon, undefined);
    } else {
      assert.match(game.source, /^https:\/\/github\.com\//, `source missing for ${game.id}`);
      assert.ok(game.licensePath && game.licensePath.startsWith(`/games/${game.id}/`));
      assert.ok(game.noticePath && game.noticePath.startsWith(`/games/${game.id}/`));
      const folder = join(gamesDir, game.id);
      assert.ok(existsSync(folder), `missing folder for ${game.id}`);
      assert.ok(existsSync(join(folder, 'index.html')), `missing index.html for ${game.id}`);
      assert.ok(existsSync(join(folder, 'NOTICE.txt')), `missing NOTICE.txt for ${game.id}`);
      const licenseFile = join(publicDir, game.licensePath.replace(/^\//, ''));
      assert.ok(existsSync(licenseFile), `missing license file for ${game.id}`);
      assert.ok(statSync(licenseFile).size > 50, `license file too small for ${game.id}`);
      assert.ok(statSync(join(folder, 'NOTICE.txt')).size > 50, `NOTICE too small for ${game.id}`);
    }
    const entry = join(publicDir, game.path.replace(/^\//, ''), 'index.html');
    assert.ok(existsSync(entry), `entry page missing for ${game.id}: ${game.path}`);
  }
});

test('CKM original games ship license, notice and font-license files', () => {
  const wordcore = GAMES.find((g) => g.id === 'wordcore');
  assert.equal(wordcore.homegrown, true);
  assert.equal(wordcore.licensePath, '/wordcore/LICENSE.txt');
  assert.equal(wordcore.noticePath, '/wordcore/NOTICE.txt');
  for (const rel of ['wordcore/LICENSE.txt', 'wordcore/NOTICE.txt', 'math-sims/LICENSE.txt', 'math-sims/NOTICE.txt']) {
    const file = join(publicDir, rel);
    assert.ok(existsSync(file), `missing ${rel}`);
    assert.ok(statSync(file).size > 100, `${rel} too small`);
    const text = readFileSync(file, 'utf8');
    assert.match(text, /CKM/);
    assert.match(text, /2026/);
  }
  for (const rel of ['wordcore/LICENSE.txt', 'math-sims/LICENSE.txt']) {
    const text = readFileSync(join(publicDir, rel), 'utf8');
    assert.match(text, /All rights reserved/);
    assert.match(text, /owned by\s+CKM/);
    assert.match(text, /ckmkh\.com and its subdomains/);
    assert.match(text, /not open source/);
  }
  for (const name of ['OFL-ChakraPetch.txt', 'OFL-SpaceGrotesk.txt', 'OFL-JetBrainsMono.txt', 'OFL-Hanuman.txt']) {
    const text = readFileSync(join(publicDir, 'assets', 'fonts', name), 'utf8');
    assert.match(text, /SIL Open Font License, Version 1\.1/, `${name} should be the OFL text`);
  }
  const mathHtml = readFileSync(join(publicDir, 'math-sims', 'index.html'), 'utf8');
  assert.match(mathHtml, /href="\/math-sims\/LICENSE\.txt"/);
  assert.match(mathHtml, /href="\/math-sims\/NOTICE\.txt"/);
  const mainJs = readFileSync(join(publicDir, 'js', 'main.js'), 'utf8');
  assert.match(mainJs, /\/wordcore\/LICENSE\.txt/);
  assert.match(mainJs, /\/wordcore\/NOTICE\.txt/);
});

test('arcade data files stay self-hosted: no trackers or external resources', () => {
  const failures = [];
  for (const game of GAMES) {
    if (game.homegrown) continue;
    const folder = join(gamesDir, game.id);
    for (const file of walk(folder)) {
      if (!isRuntimeFile(file)) continue;
      const rel = relative(gamesDir, file).replace(/\\/g, '/');
      const text = readFileSync(file, 'utf8');
      if (!TRACKER_ALLOWLIST.some((pattern) => pattern.test(rel))) {
        for (const pattern of TRACKER_PATTERNS) {
          if (pattern.test(text)) failures.push(`${rel}: tracker pattern ${pattern}`);
        }
      }
      if (['.html', '.htm', '.css'].includes(extname(file).toLowerCase())) {
        // Canonical links point at the page's own production URL and fetch nothing.
        const resourceText = text.replace(/<link\s+rel="canonical"[^>]*>/gi, '');
        for (const pattern of EXTERNAL_RESOURCE_PATTERNS) {
          if (pattern.test(resourceText)) failures.push(`${rel}: external resource ${pattern}`);
        }
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('hub UI stays English-only (no unreviewed Khmer copy outside games)', () => {
  const hubFiles = ['index.html', 'js/arcade.js', 'js/arcade-data.js', 'css/arcade.css'];
  for (const rel of hubFiles) {
    const text = readFileSync(join(publicDir, rel), 'utf8');
    assert.doesNotMatch(text, /[\u1780-\u17FF]/, `${rel} should not contain Khmer script`);
  }
  const hub = readFileSync(join(publicDir, 'index.html'), 'utf8');
  assert.doesNotMatch(hub, /lang-switch|lang-btn|data-i18n/, 'hub should not render a language switcher');
});

test('hub and WORDCORE pages are wired for their routes', () => {
  const hub = readFileSync(join(publicDir, 'index.html'), 'utf8');
  assert.match(hub, /href="\/css\/arcade\.css"/);
  assert.match(hub, /src="\/js\/arcade\.js"/);
  assert.match(hub, /https:\/\/github\.com\/chengkoungmeng-hue\/ckm-arcade/);
  assert.match(readFileSync(join(publicDir, 'math-sims', 'index.html'), 'utf8'), /https:\/\/github\.com\/chengkoungmeng-hue\/ckm-arcade\/tree\/main\/public\/math-sims/);
  assert.match(readFileSync(join(publicDir, 'js', 'main.js'), 'utf8'), /https:\/\/github\.com\/chengkoungmeng-hue\/ckm-arcade\/tree\/main\/public\/wordcore/);
  assert.doesNotMatch(hub, /<style\b/i, 'hub must not use inline <style> under style-src self');
  assert.doesNotMatch(hub, /\sstyle\s*=/i, 'hub must not use style attributes under style-src self');
  assert.doesNotMatch(hub, /<script(?![^>]*\bsrc=)[^>]*>/i, 'hub must not use inline scripts');
  assert.doesNotMatch(hub, /\/js\/main\.js/);
  const wordcore = readFileSync(join(publicDir, 'wordcore', 'index.html'), 'utf8');
  assert.match(wordcore, /src="\/js\/main\.js"/);
  assert.match(wordcore, /href="\/"/);
  const blog = readFileSync(join(publicDir, 'wordcore', 'index.html'), 'utf8');
  assert.match(blog, /CKM Arcade|ARCADE/);
});

test('headers: games get a relaxed per-path CSP, WORDCORE keeps the strict one', () => {
  const rules = parseHeaderRules(readFileSync(join(publicDir, '_headers'), 'utf8'));

  const root = resolveHeaders(rules, '/');
  const rootCsp = root.get('content-security-policy')?.value || '';
  assert.match(rootCsp, /style-src 'self';/);
  assert.doesNotMatch(rootCsp, /unsafe-eval/);

  const wordcore = resolveHeaders(rules, '/wordcore/');
  assert.equal(wordcore.get('content-security-policy')?.value, rootCsp);

  const game = resolveHeaders(rules, '/games/2048/index.html');
  const gameCsp = game.get('content-security-policy')?.value || '';
  assert.equal((gameCsp.match(/default-src/g) || []).length, 1, 'CSP should be replaced, not joined');
  assert.match(gameCsp, /style-src 'self' 'unsafe-inline'/);
  assert.doesNotMatch(gameCsp, /unsafe-eval/);
  assert.equal(game.get('x-content-type-options')?.value, 'nosniff');
  assert.equal(game.get('x-frame-options')?.value, 'DENY');

  const elevator = resolveHeaders(rules, '/games/elevator-saga/index.html').get('content-security-policy')?.value || '';
  assert.match(elevator, /script-src[^;]*'unsafe-eval'/);
  assert.match(elevator, /base-uri 'self'/);
  assert.equal((elevator.match(/default-src/g) || []).length, 1);

  const blockly = resolveHeaders(rules, '/games/blockly-games/en/maze.html').get('content-security-policy')?.value || '';
  assert.match(blockly, /script-src[^;]*'unsafe-eval'/, 'Blockly Games interpreter needs unsafe-eval');
  assert.equal((blockly.match(/default-src/g) || []).length, 1);

  const khmer = resolveHeaders(rules, '/games/khmer-typing/').get('content-security-policy')?.value || '';
  assert.match(khmer, /script-src[^;]*'unsafe-eval'/, 'Khmer Typing Vue runtime compiler needs unsafe-eval');
  assert.equal((khmer.match(/default-src/g) || []).length, 1);

  const hextris = resolveHeaders(rules, '/games/hextris/index.html').get('content-security-policy')?.value || '';
  assert.match(hextris, /script-src[^;]*'unsafe-eval'/, 'Hextris state restore (jsonfn) needs unsafe-eval');
  assert.equal((hextris.match(/default-src/g) || []).length, 1);

  assert.match(gameCsp, /base-uri 'self'/, 'games with <base href> need same-origin base-uri');

  for (const docsPath of ['/games/blockly-games/en/pond/docs.html', '/games/blockly-games/en/pond/docs']) {
    const blocklyDocs = resolveHeaders(rules, docsPath);
    assert.equal(blocklyDocs.get('x-frame-options')?.value, 'SAMEORIGIN', `Pond documentation iframe needs same-origin framing (${docsPath})`);
    const blocklyDocsCsp = blocklyDocs.get('content-security-policy')?.value || '';
    assert.match(blocklyDocsCsp, /frame-ancestors 'self'/);
    assert.doesNotMatch(blocklyDocsCsp, /frame-ancestors 'none'/);
    assert.equal((blocklyDocsCsp.match(/default-src/g) || []).length, 1);
  }
  const blocklyGame = resolveHeaders(rules, '/games/blockly-games/en/pond-duck.html');
  assert.equal(blocklyGame.get('x-frame-options')?.value, 'DENY');
  assert.match(blocklyGame.get('content-security-policy')?.value || '', /frame-ancestors 'none'/);

  const font = resolveHeaders(rules, '/assets/fonts/hanuman-khmer-400-normal.woff2');
  assert.match(font.get('cache-control')?.value || '', /immutable/);
});

test('QA fixes stay in place: no leftover analytics or beacons, fixed asset paths, single back link', () => {
  const hextrisMain = readFileSync(join(gamesDir, 'hextris', 'js', 'main.js'), 'utf8');
  assert.doesNotMatch(hextrisMain, /54\.183\.184\.126|\$\.get\(\s*['"]https?:/);
  const hextrisView = readFileSync(join(gamesDir, 'hextris', 'js', 'view.js'), 'utf8');
  assert.doesNotMatch(hextrisView, /play\.google\.com|itunes\.apple\.com|hextris\.github\.io/);
  const cssDiner = readFileSync(join(gamesDir, 'css-diner', 'js', 'restaurant.js'), 'utf8');
  assert.doesNotMatch(cssDiner, /\bga\s*\(/);
  const tfPlayground = readFileSync(join(gamesDir, 'tensorflow-playground', 'bundle.js'), 'utf8');
  assert.doesNotMatch(tfPlayground, /\bga\s*\(/);
  const scbCss = readFileSync(join(gamesDir, 'super-coding-ball', 'styles-UPN5BLMV.css'), 'utf8');
  assert.doesNotMatch(scbCss, /url\(\/assets\/icons\//);
  assert.match(scbCss, /url\(\/games\/super-coding-ball\/assets\/icons\//);
  const backScript = readFileSync(join(publicDir, 'js', 'arcade-back.js'), 'utf8');
  assert.match(backScript, /__ckmArcadeBackLoaded/, 'arcade-back.js must be idempotent');
  assert.match(backScript, /inlineMounts/, 'scrolling pages should mount the back link inline');
  assert.match(backScript, /'darwins-garage': '\.masthead__tools'/);
  assert.match(backScript, /'elevator-saga': '\.header'/);
  assert.match(backScript, /'tensorflow-playground': 'header'/);
  const backCss = readFileSync(join(publicDir, 'css', 'arcade-back.css'), 'utf8');
  assert.match(backCss, /\.arcade-game-marble-machine/);
  assert.match(backCss, /\.arcade-game-hextris/);
  assert.match(backCss, /\.arcade-game-blockly-games/);
  assert.match(backCss, /\.arcade-back-inline/);
  assert.doesNotMatch(readFileSync(join(gamesDir, 'elevator-saga', 'style.css'), 'utf8'), /#button_reset\s*\{\s*margin-left:\s*108px/);
  const typingMeteor = readFileSync(join(gamesDir, 'typing-meteor', 'index.html'), 'utf8');
  assert.match(typingMeteor, /<div>Lives: <span id="lives">5<\/span><\/div>/);
  const elevatorCss = readFileSync(join(gamesDir, 'elevator-saga', 'style.css'), 'utf8');
  assert.match(elevatorCss, /zoom:\s*min\(1,\s*calc\(\(100vw - 16px\) \/ 1220px\)\)/);
  const tfCss = readFileSync(join(gamesDir, 'tensorflow-playground', 'ckm-fixes.css'), 'utf8');
  assert.match(tfCss, /zoom:\s*min\(1,\s*calc\(\(100vw - 16px\) \/ 1020px\)\)/);
  assert.match(readFileSync(join(gamesDir, 'tensorflow-playground', 'index.html'), 'utf8'), /href="ckm-fixes\.css"/);
  const cubeCss = readFileSync(join(gamesDir, 'cube-composer', 'dist', 'main.css'), 'utf8');
  assert.match(cubeCss, /max-width:\s*800px/);
  assert.match(backCss, /\.arcade-game-darwins-garage/);
  assert.match(backCss, /\.arcade-game-tensorflow-playground/);
  const kdtypeJs = readFileSync(join(gamesDir, 'kdtype', 'assets', 'index.6653c606.js'), 'utf8');
  assert.doesNotMatch(kdtypeJs, /getWords\(n=3\)\{return sL\.filter/);
  const funWords = JSON.parse(kdtypeJs.match(/const CKM_FUN_WORDS=(\[[^\]]+\])/)[1]);
  assert.ok(funWords.length >= 100, 'expected a good pool of longer words');
  assert.equal(new Set(funWords).size, funWords.length, 'long words must be unique');
  assert.ok(funWords.every((w) => /^[a-z]{4,8}$/.test(w)), 'long words must be plain lowercase 4-8 letter words');
  assert.ok(funWords.some((w) => w.length >= 7), 'long word pool should include 7-8 letter words');
});

test('Math Lab data defines 6 labs and 30 valid questions', () => {
  assert.equal(LABS.length, 6);
  const labIds = new Set();
  for (const lab of LABS) {
    assert.ok(lab.id && !labIds.has(lab.id), `duplicate lab id ${lab.id}`);
    labIds.add(lab.id);
    assert.ok(lab.title && lab.grades && lab.desc);
  }
  assert.equal(QUESTIONS.length, 30);
  const ids = new Set();
  const answerPositions = new Set();
  const perLab = new Map(LABS.map((lab) => [lab.id, 0]));
  for (const q of QUESTIONS) {
    assert.ok(!ids.has(q.id), `duplicate question id ${q.id}`);
    ids.add(q.id);
    assert.ok(labIds.has(q.lab), `unknown lab ${q.lab} in ${q.id}`);
    perLab.set(q.lab, perLab.get(q.lab) + 1);
    assert.ok(q.prompt.length > 10);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4, `options must be unique in ${q.id}`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4);
    assert.ok(q.explanation && q.explanation.length > 10);
    answerPositions.add(q.answer);
  }
  for (const [lab, count] of perLab) assert.equal(count, 5, `${lab} should have 5 questions`);
  assert.ok(answerPositions.size >= 3, 'correct answers should be spread across option positions');
});

test('Math Lab generator produces valid questions for every topic', () => {
  let seed = 20261229;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  assert.equal(fmt(-7), '−7');
  for (const topic of [...TOPICS, 'mixed']) {
    const rounds = topic === 'mixed' ? 40 : 80;
    for (let i = 0; i < rounds; i += 1) {
      const q = generateQuestion(topic, rng);
      assert.equal(q.generated, true);
      assert.ok(TOPICS.includes(q.lab), `bad lab ${q.lab}`);
      if (topic !== 'mixed') assert.equal(q.lab, topic);
      assert.ok(q.prompt.length > 5 && q.explanation.length > 5);
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options).size, 4, `duplicate options in ${topic}: ${q.options.join(' | ')}`);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4);
      assert.ok(q.options[q.answer] && q.options[q.answer].length > 0);
    }
  }
});

test('Math Lab page is self-contained and uses original content only', () => {
  const dir = join(publicDir, 'math-sims');
  assert.deepEqual(readdirSync(dir).sort(), ['LICENSE.txt', 'NOTICE.txt', 'index.html', 'og-image.png']);
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  assert.match(html, /href="\/css\/arcade\.css"/);
  assert.match(html, /href="\/css\/math-sims\.css"/);
  assert.match(html, /src="\/js\/math-lab\.js"/);
  assert.match(html, /src="\/js\/arcade-back\.js"/);
  assert.doesNotMatch(html, /phet/i);
  assert.doesNotMatch(html, /<iframe/i);
  assert.doesNotMatch(html, /<style\b/i);
  assert.doesNotMatch(html, /\sstyle\s*=/i);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i);
  const resourceHtml = html.replace(/<link\s+rel="canonical"[^>]*>/gi, '');
  for (const pattern of EXTERNAL_RESOURCE_PATTERNS) assert.doesNotMatch(resourceHtml, pattern);
  for (const rel of ['js/math-lab.js', 'js/math-lab-data.js', 'js/math-lab-generator.js']) {
    const text = readFileSync(join(publicDir, rel), 'utf8');
    assert.doesNotMatch(text, /phet|google-analytics|https?:\/\//i, `${rel} should not reference external services`);
  }
  assert.ok(!existsSync(join(publicDir, 'js', 'math-sims.js')), 'old math-sims.js should be removed');
  assert.ok(!existsSync(join(publicDir, 'js', 'math-sims-data.js')), 'old math-sims-data.js should be removed');
  const hub = readFileSync(join(publicDir, 'index.html'), 'utf8');
  assert.match(hub, /href="\/math-sims\/"/);
  assert.match(hub, /Math Lab/);
});

test('SEO files, social cards and favicon fallbacks are complete', () => {
  const sitemap = readFileSync(join(publicDir, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 20, `expected at least 20 sitemap URLs, got ${locs.length}`);
  assert.equal(new Set(locs).size, locs.length, 'sitemap must not repeat URLs');
  for (const loc of locs) {
    assert.match(loc, /^https:\/\/game\.ckmkh\.com\//);
    const rel = loc.replace('https://game.ckmkh.com', '');
    const target = rel.endsWith('/') ? join(publicDir, rel, 'index.html') : join(publicDir, rel);
    assert.ok(existsSync(target), `sitemap URL has no file: ${loc}`);
    assert.ok(!rel.endsWith('/index.html'), `sitemap should use directory URLs, not index.html: ${loc}`);
  }
  for (const required of [
    'https://game.ckmkh.com/',
    'https://game.ckmkh.com/wordcore/',
    'https://game.ckmkh.com/math-sims/',
    'https://game.ckmkh.com/games/storm-passage/',
    'https://game.ckmkh.com/games/blockly-games/en/',
  ]) {
    assert.ok(locs.includes(required), `sitemap missing ${required}`);
  }
  for (const game of GAMES) {
    if (game.homegrown) continue;
    const expected = game.id === 'blockly-games'
      ? 'https://game.ckmkh.com/games/blockly-games/en/'
      : `https://game.ckmkh.com${game.path}`;
    assert.ok(locs.includes(expected), `sitemap missing game ${expected}`);
  }
  const robots = readFileSync(join(publicDir, 'robots.txt'), 'utf8');
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  assert.match(robots, /Disallow: \/api\//);
  assert.match(robots, /Sitemap: https:\/\/game\.ckmkh\.com\/sitemap\.xml/);
  for (const [rel, w, h] of [
    ['og-image.png', 1200, 630],
    ['wordcore/og-image.png', 1200, 630],
    ['math-sims/og-image.png', 1200, 630],
    ['apple-touch-icon.png', 180, 180],
    ['favicon-32x32.png', 32, 32],
    ['favicon-16x16.png', 16, 16],
  ]) {
    const buf = readFileSync(join(publicDir, rel));
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${rel} should be a PNG`);
    assert.equal(buf.readUInt32BE(16), w, `${rel} width`);
    assert.equal(buf.readUInt32BE(20), h, `${rel} height`);
  }
  assert.ok(existsSync(join(publicDir, 'favicon.ico')), 'missing favicon.ico');
  assert.ok(existsSync(join(publicDir, 'favicon.svg')), 'missing favicon.svg');
  const mainPages = [
    ['index.html', 'https://game.ckmkh.com/', 'https://game.ckmkh.com/og-image.png'],
    ['wordcore/index.html', 'https://game.ckmkh.com/wordcore/', 'https://game.ckmkh.com/wordcore/og-image.png'],
    ['math-sims/index.html', 'https://game.ckmkh.com/math-sims/', 'https://game.ckmkh.com/math-sims/og-image.png'],
  ];
  for (const [rel, url, image] of mainPages) {
    const html = readFileSync(join(publicDir, rel), 'utf8');
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`), `${rel} canonical`);
    assert.ok(html.includes(`<meta property="og:url" content="${url}">`), `${rel} og:url`);
    assert.ok(html.includes(`<meta property="og:image" content="${image}">`), `${rel} og:image`);
    assert.ok(html.includes('<meta property="og:image:width" content="1200">'), `${rel} og:image:width`);
    assert.ok(html.includes('<meta property="og:image:height" content="630">'), `${rel} og:image:height`);
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'), `${rel} twitter:card`);
    assert.ok(html.includes('<link rel="icon" href="/favicon.ico" sizes="any">'), `${rel} favicon.ico`);
    assert.ok(html.includes('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">'), `${rel} apple-touch-icon`);
    assert.ok(html.includes('<link rel="icon" type="image/svg+xml" href="/favicon.svg">'), `${rel} favicon.svg`);
  }
  for (const game of GAMES) {
    if (game.homegrown) continue;
    const entry = game.id === 'blockly-games'
      ? join(gamesDir, game.id, 'en', 'index.html')
      : join(gamesDir, game.id, 'index.html');
    const html = readFileSync(entry, 'utf8');
    assert.match(html, /<meta[^>]+name=["']?description["']?/i, `${game.id} should declare meta description`);
    assert.match(html, /<link rel="canonical" href="https:\/\/game\.ckmkh\.com\/games\//, `${game.id} should declare a canonical game URL`);
    assert.match(html, /<meta\s+property="og:title"\s+content="[^"]+"\s*\/?>/, `${game.id} should declare og:title`);
    assert.match(html, /<meta\s+property="og:image"\s+content="https:\/\/game\.ckmkh\.com\/og-image\.png"\s*\/?>/, `${game.id} should declare og:image`);
    assert.match(html, /<meta\s+name="twitter:card"\s+content="summary_large_image"\s*\/?>/, `${game.id} should declare twitter:card`);
  }
});

test('every game page links back to the arcade', () => {
  for (const game of GAMES) {
    if (game.homegrown) continue;
    const entryFile = game.id === 'blockly-games'
      ? join(gamesDir, game.id, 'en', 'index.html')
      : join(gamesDir, game.id, 'index.html');
    const html = readFileSync(entryFile, 'utf8');
    assert.match(html, /\/js\/arcade-back\.js/, `${game.id} entry page is missing the arcade back link`);
  }
  assert.ok(existsSync(join(publicDir, 'js', 'arcade-back.js')));
  assert.ok(existsSync(join(publicDir, 'css', 'arcade-back.css')));
});
