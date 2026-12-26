// Run only with an explicitly configured, trusted local workspace.
import { closeSync, lstatSync, openSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const marker = '/* afx-worktree */ ';

// Keep offsets in the original JSONC. Validate the complete document before
// splicing a single array element. Never serialize the user's settings.
function parse(text) {
  const tokens = [];
  const scanner = /"(?:\\.|[^"\\])*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|\s+|[^\s"\/{}\[\],:]+|./gy;
  let depth = 0;
  for (const match of text.matchAll(scanner)) {
    const value = match[0];
    if (/^(?:\s|\/\/|\/\*)/.test(value)) continue;
    if (value === ']' || value === '}') depth--;
    tokens.push({ value, depth, start: match.index, end: match.index + value.length });
    if (value === '[' || value === '{') depth++;
  }
  const json = tokens.map(({value}, i) =>
    value === ',' && [']','}'].includes(tokens[i+1]?.value) &&
    !['[','{',','].includes(tokens[i-1]?.value) ? '' : value).join(' ');
  const doc = JSON.parse(json);
  const keys = tokens.filter((t,i) => t.depth === 1 && t.value.startsWith('"') &&
    tokens[i+1]?.value === ':' && JSON.parse(t.value) === 'folders');
  if (keys.length !== 1 || !Array.isArray(doc.folders)) throw Error('Expected one folders array');
  const open = tokens.indexOf(keys[0]) + 2;
  const items = [];
  for (let i = open + 1; tokens[i].depth > 1; i++) {
    if (tokens[i].depth === 2 && tokens[i].value === '{') {
      const start = tokens[i].start;
      while (tokens[i].value !== '}' || tokens[i].depth !== 2) i++;
      items.push({start, end: tokens[i].end, comma: tokens[i+1].value === ','});
    }
  }
  if (items.length !== doc.folders.length ||
      doc.folders.some(f => typeof f?.path !== 'string' && typeof f?.uri !== 'string')) {
    throw Error('Unsupported folder entry');
  }
  return {folders: doc.folders, items, offset: tokens[open].end};
}

function canonical(path) {
  try { return realpathSync.native(path); }
  catch (err) { if (err.code === 'ENOENT') return resolve(path); throw err; }
}

function lock(file) {
  for (let i = 0; i < 40; i++) {
    try { closeSync(openSync(file, 'wx', 0o600)); return; }
    catch (err) {
      if (err.code !== 'EEXIST') throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  throw Error('Tracker busy. Check its owner before retrying.');
}

export function update(action, file, target, beforeReplace = () => {}) {
  if (!file) return 'disabled';
  if (!['status','add','retire'].includes(action) || !target || !file.endsWith('.code-workspace')) {
    throw Error('Use status|add|retire TRACKER.code-workspace WORKTREE');
  }
  const root = dirname(resolve(file));
  const path = canonical(target);
  const key = relative(root, path).split(sep).join('/') || '.';
  if (action === 'add' && !lstatSync(path).isDirectory()) throw Error('Expected a worktree directory');
  const writing = action !== 'status';
  const guard = file + '.afx-lock';
  const tmp = file + '.' + randomUUID();
  if (writing) lock(guard);
  let created = false;
  try {
    const stat = lstatSync(file);
    if (!stat.isFile() || (writing && !(stat.mode & 0o222))) throw Error('Expected a writable local workspace');
    const original = readFileSync(file, 'utf8');
    const {folders, items, offset} = parse(original);
    const index = folders.findIndex(f => typeof f.path === 'string' && canonical(resolve(root, f.path)) === path);
    if (action === 'status') return index < 0 ? 'absent' : 'present';
    const newline = original.includes('\r\n') ? '\r\n' : '\n';
    const prefix = newline + '    ' + marker;
    const entry = JSON.stringify({path:key});
    let next;
    if (action === 'add') {
      if (index >= 0) return 'present';
      next = original.slice(0, offset) + prefix + entry + (items.length ? ',' : '') + original.slice(offset);
    } else {
      if (index < 0) return 'absent';
      const {start, end, comma} = items[index];
      if (original.slice(start - prefix.length, end) !== prefix + entry) return 'manual';
      let left = start - prefix.length;
      if (!comma && index && original[left - 1] === ',') left--;
      next = original.slice(0, left) + original.slice(end + (comma ? 1 : 0));
    }
    parse(next);
    const fd = openSync(tmp, 'wx', stat.mode & 0o777);
    created = true;
    try { writeFileSync(fd, next); } finally { closeSync(fd); }
    beforeReplace();
    if (readFileSync(file, 'utf8') !== original) throw Error('Tracker changed. Re-read and retry.');
    renameSync(tmp, file);
    created = false;
    if (readFileSync(file, 'utf8') !== next) throw Error('Tracker changed after replacement. Inspect before retrying.');
    return action === 'add' ? 'added' : 'removed';
  } finally {
    if (created) unlinkSync(tmp);
    if (writing) unlinkSync(guard);
  }
}

if (process.argv[1] && canonical(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [action, file, target] = process.argv.slice(2);
  console.log(update(action, file, target));
}
