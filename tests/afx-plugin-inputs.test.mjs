import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
test('unlisted files and unsafe pack names fail before output is replaced', t => {
  const repo = mkdtempSync(join(tmpdir(), 'afx-inputs-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  for (const file of ['skills', 'scripts', 'packs', 'assets', 'LICENSE', 'skills.json']) {
    cpSync(join(root, file), join(repo, file), { recursive: true });
  }
  const build = () => execFileSync(process.execPath, ['scripts/build-plugins.mjs'], {cwd: repo, stdio: 'pipe'});
  mkdirSync(join(repo, 'plugins'));
  const sentinel = join(repo, 'plugins/keep.txt');
  writeFileSync(sentinel, 'existing');
  const extra = join(repo, 'skills/qa/afx-qa-methodology/private.md');
  writeFileSync(extra, 'do not package');
  assert.throws(build, /Unexpected skill input/);
  rmSync(extra);
  const pack = join(repo, 'packs/afx-pack-qa.yaml');
  writeFileSync(pack, 'plugin-name: ../outside\n' + readFileSync(pack, 'utf8'));
  assert.throws(build, /Invalid plugin name/);
  assert.equal(readFileSync(sentinel, 'utf8'), 'existing');
});
