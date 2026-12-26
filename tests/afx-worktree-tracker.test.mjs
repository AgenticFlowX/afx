import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { update } from '../skills/dev/afx-git-workflow/scripts/tracker.mjs';

const script = fileURLToPath(new URL('../skills/dev/afx-git-workflow/scripts/tracker.mjs', import.meta.url));
const original = '{\r\n "settings": {"folders": [], "example": "// ]"}, // keep\r\n "folders": [ /* mine */ {"path":"manual"}, ],\r\n}';
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'tracker-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const file = join(root, 'Tracker.code-workspace');
  writeFileSync(file, original);
  const targets = ['a', 'b', 'manual'].map(name => join(root, name));
  for (const dir of targets) mkdirSync(dir);
  return {file, targets, read: () => readFileSync(file, 'utf8')};
}

test('serializes two writers, preserves manual entries and round-trips JSONC', async t => {
  const {file, targets:[a,b,manual], read} = fixture(t);
  const add = target => promisify(execFile)(process.execPath, [script, 'add', file, target]);
  await Promise.all([add(a), add(b)]);
  const snapshot = read();
  assert.equal(update('add', file, a), 'present');
  assert.equal(update('status', file, b), 'present');
  assert.equal(update('retire', file, manual), 'manual');
  assert.equal(read(), snapshot);
  assert.equal(update('retire', file, a), 'removed');
  assert.equal(update('retire', file, b), 'removed');
  assert.equal(read(), original);
});

test('waits for an existing owner before retrying the workspace lock', t => {
  const {file, targets:[a]} = fixture(t);
  const guard = file + '.afx-lock';
  writeFileSync(guard, 'owner');
  const wait = Atomics.wait;
  const pause = t.mock.method(Atomics, 'wait', (view, index, expected, timeout) => {
    assert.equal(timeout, 50);
    assert.equal(wait(view, index, expected, timeout), 'timed-out');
    assert.equal(readFileSync(guard, 'utf8'), 'owner');
    rmSync(guard);
  });
  assert.equal(update('add', file, a), 'added');
  assert.equal(pause.mock.callCount(), 1);
});

test('disabled, malformed, read-only and conflicting trackers preserve existing bytes', t => {
  const {file, targets:[a], read} = fixture(t);
  assert.equal(update('add', undefined, a), 'disabled');
  assert.equal(update('status', file, a), 'absent');
  assert.equal(read(), original);
  chmodSync(file, 0o444);
  assert.throws(() => update('add', file, a));
  chmodSync(file, 0o644);
  assert.throws(() => update('add', file, a, () => writeFileSync(file, original + ' ')), /changed/);
  assert.equal(read(), original + ' ');
  for (const bad of ['{}','{"folders":[}', '{"folders":[],"folders":[]}', '{"folders":[null]}']) {
    writeFileSync(file, bad);
    assert.throws(() => update('add', file, a));
    assert.equal(read(), bad);
  }
});
