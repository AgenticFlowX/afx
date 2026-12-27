import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const direct = 'skills/qa/afx-agent-led-demo';
const plugin = 'plugins/afx-qa/skills/agent-led-demo';

test('the standalone demo and Claude package both carry the scenario and setup prompt', () => {
  for (const dir of [direct, plugin]) {
    const skill = read(dir + '/SKILL.md');
    assert.match(skill, /agent-led-demos\//);
    assert.match(skill, /external artifact policy takes precedence/);
    assert.match(skill, /WATCH/);
    for (const name of ['scenario', 'start']) {
      const asset = 'assets/' + name + '.md';
      assert.ok(skill.includes(asset));
      assert.equal(read(dir + '/' + asset), read(direct + '/' + asset));
    }
  }
});

test('all planning surfaces advertise a preview and delegate to optional QA', () => {
  const catalog = JSON.parse(read('skills/agenticflowx/afx-help/references/commands.json'));
  for (const id of ['sprint', 'spec', 'dash']) {
    const command = catalog.skills.find(item => item.id === 'afx-' + id);
    assert.ok(command.subcommands.includes('demo'), id);
    const skill = read('skills/agenticflowx/afx-' + id + '/SKILL.md');
    assert.match(skill, /\/afx-agent-led-demo/);
    assert.match(skill, /preview/i);
    assert.match(read('plugins/afx/skills/' + id + '/SKILL.md'), /\/afx-qa:agent-led-demo/);
  }
});

test('the layout probe is distributed unmodified and rejects malformed limits before reading a page', async () => {
  const path = 'scripts/inspect-layout.mjs';
  assert.equal(read('skills/qa/afx-ui-acceptance/' + path), read('plugins/afx-qa/skills/ui-acceptance/' + path));
  const { inspectLayout } = await import('../skills/qa/afx-ui-acceptance/scripts/inspect-layout.mjs');
  for (const limit of [-1, NaN, Infinity, '6px']) {
    assert.throws(() => inspectLayout({ minPadding: limit }), TypeError);
  }
});

test('core handoffs resolve the same guide in direct skills and the Claude plugin', () => {
  const guide = 'references/product-quality.md';
  const canonical = read('skills/agenticflowx/afx-help/' + guide);
  const packaged = read('plugins/afx/skills/help/' + guide);
  for (const id of ['sprint', 'spec', 'design', 'dash', 'next', 'dev', 'task', 'check', 'session']) {
    const direct = read('skills/agenticflowx/afx-' + id + '/SKILL.md');
    const plugin = read('plugins/afx/skills/' + id + '/SKILL.md');
    assert.ok(direct.includes('../afx-help/' + guide), id);
    assert.ok(plugin.includes('../help/' + guide), id);
  }
  for (const command of ['agent-led-demo', 'agent-led-acceptance', 'ui-acceptance']) {
    assert.ok(canonical.includes('/afx-' + command));
    assert.ok(packaged.includes('/afx-qa:' + command));
  }
  assert.doesNotMatch(packaged, /\/afx-(agent-led|ui-acceptance)/);
  assert.match(canonical, /Status reads existing evidence only/);
  assert.match(canonical, /With core alone/);
});

test('the product quality prompt and evidence format travel with the optional UI skill', () => {
  const path = 'assets/product-quality.md';
  const source = read('skills/qa/afx-ui-acceptance/' + path);
  assert.equal(read('plugins/afx-qa/skills/ui-acceptance/' + path), source);
  assert.ok(read('skills/qa/afx-ui-acceptance/SKILL.md').includes(path));
  for (const row of ['Function', 'Visual quality', 'Usability', 'Accessibility']) {
    assert.ok(source.includes('| ' + row + ' |'));
  }
});
