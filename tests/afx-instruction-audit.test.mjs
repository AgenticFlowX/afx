import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('instruction audit compares only requested inputs without disclosing or modifying them', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'private-test-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'local'));
  const inputs = ['AGENTS.md', 'CLAUDE.md', 'SKILL.md', 'local/SKILL.md', 'settings.json'];
  for (const [i, name] of inputs.entries()) {
    writeFileSync(join(cwd, name), ['', 'private text', 'private text', 'other', '{}'][i]);
  }
  const snapshot = () => [readdirSync(cwd), readdirSync(join(cwd, 'local')), ...inputs.map(name => {
    const file = join(cwd, name);
    return [statSync(file).mtimeMs, readFileSync(file)];
  })];
  const before = snapshot();
  const cli = fileURLToPath(new URL('../examples/engineering-profiles/audit.mjs', import.meta.url));
  const run = spawnSync(process.execPath, [cli, ...inputs, 'local/AGENTS.md'], { cwd, encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.equal(run.stderr, '');
  assert.deepEqual(run.stdout.trim().split('\n').map(line => JSON.parse(line)), [
    'empty', 'first', 'identical to 2', 'different', 'unsupported or unreadable', 'missing',
  ].map((result, i) => ({ input: i + 1, result })));
  assert.deepEqual(snapshot(), before);
});
