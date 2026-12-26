import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

for (const root of ['skills/agenticflowx/afx-', 'plugins/afx/skills/']) {
  const read = path => readFileSync(new URL('../' + root + path, import.meta.url), 'utf8');

  test(root + ' link checks and tracker status are read-only', () => {
    const links = read('check/references/links.md');
    assert.match(links, /never repair files/i);
    assert.doesNotMatch(links, /fix.*immediately|what was fixed/i);
    assert.match(read('next/SKILL.md'), /Never add, retire or open folders/);
    assert.match(read('task/references/code.md'), /without the Dev pack/);
  });

  test(root + ' checks evidence before writing and preserves Human sign-off', () => {
    const verify = read('task/references/verify.md');
    assert.match(verify, /Decide the verdict first[\s\S]+Record only an eligible pass/);
    assert.match(verify, /\[PARTIAL\].*\[MISSING\].*leave every file unchanged/);
    assert.match(verify, /including checked groups/);
    assert.doesNotMatch(read('task/references/lifecycle.md'), /After .*verify.*append a new row/i);
    const complete = read('task/references/complete.md');
    assert.match(complete, /Stop on missing, stale, blocked or failing results/);
    assert.match(complete, /Never set Human/);
  });
}
