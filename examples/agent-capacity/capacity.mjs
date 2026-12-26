// Cooperative scheduling on one local filesystem. One nonempty directory per slot.
import { randomUUID } from 'node:crypto';
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ownerPattern = /^afx-[a-f0-9-]{36}$/;

function inspect(slot, now) {
  try {
    if (!lstatSync(slot).isDirectory()) throw Error('Expected a local slot directory');
    const entries = readdirSync(slot);
    if (!entries.length) return { state: 'busy' }; // A release may be in progress.
    if (entries.length !== 1 || !ownerPattern.test(entries[0])) throw Error('Unexpected slot contents');
    const owner = entries[0];
    if (!lstatSync(join(slot, owner)).isFile()) throw Error('Invalid slot entry');
    const expires = Number(readFileSync(join(slot, owner), 'utf8'));
    if (!Number.isSafeInteger(expires)) throw Error('Invalid expiry');
    return { state: expires <= now ? 'expired' : 'busy', expires, owner };
  } catch (err) {
    if (err.code === 'ENOENT') return { state: 'free' };
    throw err;
  }
}

export function status(slot, now = Date.now()) {
  const { state, expires } = inspect(slot, now);
  return { state, expires };
}

export function release(slot, owner) {
  if (!ownerPattern.test(owner)) throw Error('Invalid owner ID');
  try {
    // Never recursively remove the slot. A successor has a different filename.
    if (!lstatSync(slot).isDirectory()) throw Error('Unexpected slot');
    unlinkSync(join(slot, owner));
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    throw err;
  }
  try { rmdirSync(slot); } catch (err) {
    if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(err.code)) throw err;
  }
  return true;
}

export function claim(slot, seconds, now = Date.now()) {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 14400) throw Error('Use 1–14400 seconds');
  mkdirSync(dirname(slot), { recursive: true, mode: 0o700 });
  const current = inspect(slot, now);
  if (current.state === 'busy') return { state: 'busy', expires: current.expires };
  if (current.state === 'expired') release(slot, current.owner);
  const owner = 'afx-' + randomUUID();
  const expires = now + seconds * 1000;
  const tmp = mkdtempSync(join(dirname(slot), '.' + basename(slot) + '-'));
  try {
    writeFileSync(join(tmp, owner), String(expires), { mode: 0o600 });
    // Atomic rename cannot replace a nonempty directory on a local filesystem.
    renameSync(tmp, slot);
    return { state: 'claimed', owner, expires };
  } catch (err) {
    release(tmp, owner);
    if (['EEXIST', 'ENOTEMPTY', 'EPERM', 'EACCES'].includes(err.code) && status(slot).state === 'busy') {
      return { state: 'busy' };
    }
    throw err;
  }
}

export function budget(provider, account, reports, now = Date.now()) {
  function check(window) {
    const matches = reports.filter(r => r.provider === provider && r.account === account && r.window === window);
    if (matches.length !== 1 || !provider || !account) return 'unknown';
    const r = matches[0];
    const age = now - Date.parse(r.observed);
    if (typeof r.source !== 'string' || !r.source.trim() || !(age >= 0 && age <= 3600000) ||
        !(Date.parse(r.reset) > now) || ![r.remaining, r.reserve].every(n => Number.isFinite(n) && n >= 0)) {
      return 'unknown';
    }
    return r.remaining === 0 ? 'exhausted' : r.remaining <= r.reserve ? 'reserve' : 'available';
  }
  return { daily: check('daily'), weekly: check('weekly') };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, path, arg, file] = process.argv.slice(2);
  let result;
  if (command === 'status' && path) result = status(path);
  else if (command === 'claim' && path) result = claim(path, Number(arg));
  else if (command === 'release' && path) result = { released: release(path, arg) };
  else if (command === 'budget' && file) result = budget(path, arg, JSON.parse(readFileSync(file, 'utf8')));
  else throw Error('Use status SLOT, claim SLOT SECONDS, release SLOT OWNER or budget PROVIDER ACCOUNT FILE');
  console.log(JSON.stringify(result));
}
