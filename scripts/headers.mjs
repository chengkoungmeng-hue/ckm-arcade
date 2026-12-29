// Parser and matcher for the Cloudflare `_headers` file subset used by this site.
// Supports splat patterns (`*`), detach (`! Header-Name`) and UTF-8 rule ordering,
// which mirrors the Workers static-assets behaviour documented by Cloudflare.

export function parseHeaderRules(text) {
  const rules = [];
  let current = null;
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;
    if (!/^\s/.test(rawLine)) {
      current = { pattern: rawLine.trim(), entries: [] };
      rules.push(current);
      continue;
    }
    if (!current) continue;
    const line = rawLine.trim();
    if (line.startsWith('!')) {
      const name = line.slice(1).trim().replace(/:$/, '').trim();
      if (name) current.entries.push({ detach: true, name });
      continue;
    }
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const name = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (name) current.entries.push({ detach: false, name, value });
  }
  return rules;
}

function patternToRegExp(pattern) {
  if (pattern.includes('*')) {
    const [head, ...rest] = pattern.split('*');
    const tail = rest.join('*');
    return new RegExp(`^${escapeRegExp(head)}[\\s\\S]*${escapeRegExp(tail)}$`);
  }
  return new RegExp(`^${escapeRegExp(pattern)}$`);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function matchHeaderRules(rules, pathname) {
  return rules
    .filter((rule) => patternToRegExp(rule.pattern).test(pathname))
    .slice()
    .sort((a, b) => Buffer.compare(Buffer.from(a.pattern, 'utf8'), Buffer.from(b.pattern, 'utf8')));
}

export function resolveHeaders(rules, pathname) {
  const result = new Map();
  for (const rule of matchHeaderRules(rules, pathname)) {
    for (const entry of rule.entries) {
      const key = entry.name.toLowerCase();
      if (entry.detach) {
        result.delete(key);
        continue;
      }
      if (result.has(key)) {
        const existing = result.get(key);
        result.set(key, {
          name: existing.name,
          value: `${existing.value}, ${entry.value}`,
        });
      } else {
        result.set(key, { name: entry.name, value: entry.value });
      }
    }
  }
  return result;
}

export function applyHeaders(res, rules, pathname) {
  for (const { name, value } of resolveHeaders(rules, pathname).values()) {
    res.setHeader(name, value);
  }
}
