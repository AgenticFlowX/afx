import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { budget, claim, release, status } from '../examples/agent-capacity/capacity.mjs';

const helper = fileURLToPath(new URL('../examples/agent-capacity/capacity.mjs', import.meta.url));
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'afx-capacity-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'slot');
}

test('two independent processes cannot both claim a heavy slot', async t => {
  const path = fixture(t);
  assert.equal(status(path).state, 'free');
  assert.equal(existsSync(path), false);
  const attempt = async () => JSON.parse((await promisify(execFile)(process.execPath,
    [helper, 'claim', path, '60'])).stdout);
  const results = await Promise.all([attempt(), attempt()]);
  assert.deepEqual(results.map(r => r.state).sort(), ['busy', 'claimed']);
  assert.equal(results.find(r => r.state === 'busy').owner, undefined);
});

test('expired claims can be replaced without a stale owner releasing the new claim', t => {
  const path = fixture(t);
  assert.throws(() => claim(path, -3));
  const first = claim(path, 5, 1000);
  assert.equal(claim(path, 5, 5500).state, 'busy');
  const next = claim(path, 5, 6001);
  assert.equal(next.state, 'claimed');
  assert.equal(release(path, first.owner), false);
  assert.equal(status(path, 6500).state, 'busy');
  assert.equal(release(path, next.owner), true);
  assert.equal(status(path).state, 'free');
});

test('usage is scoped, timestamped and independent of token counts', () => {
  const now = Date.parse('2026-05-04T10:00:00.000Z');
  const report = { provider: 'demo', account: 'test', window: 'weekly', source: 'manual',
    observed: '2026-05-04T09:55:00.000Z', reset: '2026-05-05T10:00:00.000Z', remaining: 10, reserve: 10 };
  const read = (delta = {}) => budget('demo', 'test', [{...report, ...delta}], now);
  assert.deepEqual(read(), { daily: 'unknown', weekly: 'reserve' });
  assert.equal(read({remaining: 0}).weekly, 'exhausted');
  assert.equal(read({remaining: 11}).weekly, 'available');
  for (const delta of [{account: 'other'}, {source: ''}, {provider: 'other'}, {remaining: null},
    {observed: '2026-04-01T00:00:00.000Z'}, {reset: '2026-05-04T10:00:00.000Z'}, {remaining: undefined, tokens: 2}]) {
    assert.equal(read(delta).weekly, 'unknown');
  }
});
