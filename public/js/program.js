// Program model, block serialization, text DSL parser, and node counting.

export const MAX_NODES = 60;
export const MAX_REPEAT = 99;
export const MAX_CODE_LENGTH = 4000;

export const CONDITION_LABELS = {
  wall_ahead: 'WALL AHEAD',
  glitch_ahead: 'GLITCH AHEAD',
};

export function createNode(type, extra = {}) {
  if (type === 'repeat') {
    const times = Number.isFinite(extra.times) ? Math.max(1, Math.min(MAX_REPEAT, Math.floor(extra.times))) : 3;
    return { type: 'repeat', times, body: extra.body || [] };
  }
  if (type === 'if') {
    return {
      type: 'if',
      cond: extra.cond === 'glitch_ahead' ? 'glitch_ahead' : 'wall_ahead',
      then: extra.then || [],
      else: extra.else || [],
    };
  }
  if (['move', 'left', 'right', 'zap'].includes(type)) {
    return { type };
  }
  throw new Error(`Unknown command: ${type}`);
}

export function cloneProgram(program) {
  return JSON.parse(JSON.stringify(program));
}

export function countNodes(program) {
  let total = 0;
  for (const node of program) {
    total += 1;
    if (node.type === 'repeat') total += countNodes(node.body);
    if (node.type === 'if') total += countNodes(node.then) + countNodes(node.else);
  }
  return total;
}

export function containerAt(program, path) {
  let container = program;
  for (const step of path) {
    const node = container[step.index];
    if (!node) throw new Error('Invalid container path');
    container = node[step.branch];
    if (!Array.isArray(container)) throw new Error('Invalid container path');
  }
  return container;
}

// `index` inserts at that position; without it the node goes to the end.
export function addNode(program, path, node, index = null) {
  if (countNodes(program) + countNodes([node]) > MAX_NODES) {
    throw new Error(`Program is full (${MAX_NODES} max blocks).`);
  }
  const container = containerAt(program, path);
  if (index === null) container.push(node);
  else container.splice(Math.max(0, Math.min(index, container.length)), 0, node);
}

export function removeAt(program, path, index) {
  const container = containerAt(program, path);
  container.splice(index, 1);
}

export function serializeProgram(program, indent = 0) {
  const pad = '  '.repeat(indent);
  const lines = [];
  for (const node of program) {
    if (node.type === 'repeat') {
      lines.push(`${pad}repeat ${node.times} {`);
      if (node.body.length === 0) lines.push(`${pad}  # add commands inside the loop`);
      else lines.push(...serializeProgram(node.body, indent + 1).split('\n'));
      lines.push(`${pad}}`);
    } else if (node.type === 'if') {
      lines.push(`${pad}if ${node.cond} {`);
      if (node.then.length === 0) lines.push(`${pad}  # nothing here yet`);
      else lines.push(...serializeProgram(node.then, indent + 1).split('\n'));
      lines.push(`${pad}} else {`);
      if (node.else.length === 0) lines.push(`${pad}  # nothing here yet`);
      else lines.push(...serializeProgram(node.else, indent + 1).split('\n'));
      lines.push(`${pad}}`);
    } else {
      lines.push(`${pad}${node.type}`);
    }
  }
  return lines.join('\n');
}

class Parser {
  constructor(source) {
    this.tokens = [];
    this.error = null;
    this.pos = 0;
    this.nodeCount = 0;
    this.tokenize(source);
  }

  tokenize(source) {
    const clean = source.replace(/\r\n/g, '\n');
    if (clean.length > MAX_CODE_LENGTH) {
      this.error = 'Code is too long.';
      return;
    }
    const lines = clean.split('\n');
    for (let lineNo = 0; lineNo < lines.length; lineNo += 1) {
      let line = lines[lineNo];
      const comment = line.indexOf('#');
      if (comment >= 0) line = line.slice(0, comment);
      line = line.trim();
      if (!line) continue;
      if (line.length > 200) {
        this.error = `Line ${lineNo + 1}: line is too long.`;
        return;
      }
      const words = line.replace(/[{}]/g, ' $& ').split(/\s+/).filter(Boolean);
      for (const word of words) {
        this.tokens.push({ value: word.toLowerCase(), line: lineNo + 1 });
      }
    }
  }

  peek() {
    return this.tokens[this.pos];
  }

  next() {
    const token = this.tokens[this.pos];
    this.pos += 1;
    return token;
  }

  fail(message) {
    if (!this.error) this.error = message;
  }

  bump(kind = 'node') {
    this.nodeCount += 1;
    if (this.nodeCount > MAX_NODES && !kind.includes('body')) {
      this.fail(`Too many blocks. The limit is ${MAX_NODES}.`);
    }
  }

  parse() {
    if (this.error) return null;
    const program = this.parseList(false);
    if (this.error) return null;
    const extra = this.peek();
    if (extra) {
      this.fail(`Line ${extra.line}: unexpected "${extra.value}".`);
      return null;
    }
    return program;
  }

  parseList(expectClosingBrace) {
    const list = [];
    while (this.pos < this.tokens.length) {
      const token = this.peek();
      if (token.value === '}') {
        if (expectClosingBrace) {
          this.next();
          return list;
        }
        this.fail(`Line ${token.line}: extra "}".`);
        return null;
      }
      const node = this.parseStatement();
      if (this.error) return null;
      if (node) list.push(node);
    }
    if (expectClosingBrace) {
      this.fail('Missing closing "}".');
      return null;
    }
    return list;
  }

  parseBlock() {
    const open = this.next();
    if (!open || open.value !== '{') {
      this.fail(open ? `Line ${open.line}: expected "{".` : 'Expected "{".');
      return null;
    }
    return this.parseList(true);
  }

  parseStatement() {
    const token = this.next();
    if (!token) return null;
    const value = token.value;
    if (['move', 'forward', 'left', 'right', 'zap'].includes(value)) {
      this.bump();
      if (value === 'forward') return { type: 'move' };
      return { type: value };
    }
    if (value === 'repeat') {
      const count = this.next();
      if (!count) {
        this.fail(`Line ${token.line}: repeat needs a number, like "repeat 3 { ... }".`);
        return null;
      }
      if (!/^\d+$/.test(count.value)) {
        this.fail(`Line ${count.line}: "${count.value}" is not a repeat count. Use a number from 1 to ${MAX_REPEAT}.`);
        return null;
      }
      const times = Number(count.value);
      if (times < 1 || times > MAX_REPEAT) {
        this.fail(`Line ${count.line}: repeat count must be 1 to ${MAX_REPEAT}.`);
        return null;
      }
      const body = this.parseBlock();
      if (!body) return null;
      this.bump();
      return { type: 'repeat', times, body };
    }
    if (value === 'if') {
      const condToken = this.next();
      if (!condToken) {
        this.fail(`Line ${token.line}: if needs a condition: wall_ahead or glitch_ahead.`);
        return null;
      }
      if (!Object.prototype.hasOwnProperty.call(CONDITION_LABELS, condToken.value)) {
        this.fail(`Line ${condToken.line}: unknown condition "${condToken.value}". Use wall_ahead or glitch_ahead.`);
        return null;
      }
      const thenBranch = this.parseBlock();
      if (!thenBranch) return null;
      let elseBranch = [];
      const after = this.peek();
      if (after && after.value === 'else') {
        this.next();
        elseBranch = this.parseBlock();
        if (!elseBranch) return null;
      }
      this.bump();
      return { type: 'if', cond: condToken.value, then: thenBranch, else: elseBranch };
    }
    this.fail(`Line ${token.line}: unknown command "${token.value}".`);
    return null;
  }
}

export function parseCode(source) {
  const parser = new Parser(String(source ?? ''));
  if (parser.error) return { program: null, error: parser.error };
  const program = parser.parse();
  if (parser.error || !program) return { program: null, error: parser.error || 'Could not parse the code.' };
  if (program.length === 0) return { program: null, error: 'Add at least one command.' };
  if (countNodes(program) > MAX_NODES) {
    return { program: null, error: `Too many blocks. The limit is ${MAX_NODES}.` };
  }
  return { program, error: null };
}

export function programToCode(program) {
  return serializeProgram(program);
}
