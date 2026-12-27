import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const entry = 'afx-agent-led-acceptance';

test('the direct skill installs alone and the QA plugin includes its UI companion', t => {
  const dir = mkdtempSync(join(tmpdir(), 'afx-qa-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const direct = join(dir, '.agents/skills', entry);
  const plugin = join(dir, 'afx-qa');
  cpSync(join(root, 'skills/qa', entry), direct, { recursive: true });
  cpSync(join(root, 'plugins/afx-qa'), plugin, { recursive: true });
  const read = path => readFileSync(path, 'utf8');
  const name = folder => read(join(folder, 'SKILL.md')).match(/^name: (.+)$/m)?.[1];
  assert.equal(name(direct), entry);
  assert.doesNotMatch(read(join(direct, 'SKILL.md')), /\.\.\//);
  const command = 'agent-led-acceptance';
  assert.equal(name(join(plugin, 'skills', command)), command);
  assert.equal(name(join(plugin, 'skills/ui-acceptance')), 'ui-acceptance');
  assert.match(read(join(plugin, 'README.md')), /\/afx-qa:agent-led-acceptance\b/);
  assert.deepEqual(readdirSync(join(plugin, 'skills')).sort(),
    [command, 'agent-led-demo', 'qa-methodology', 'spec-test-planning', 'ui-acceptance']);
  const manifest = JSON.parse(read(join(plugin, '.claude-plugin/plugin.json')));
  const catalog = JSON.parse(read(join(root, 'skills.json')));
  assert.equal(manifest.name, 'afx-qa');
  assert.equal(manifest.description, catalog.afx.packs['afx-pack-qa'].description);
  assert.match(read(join(plugin, 'skills', command, 'SKILL.md')), /\/afx-qa:ui-acceptance\b/);
  for (const planner of ['qa-methodology', 'spec-test-planning']) {
    assert.match(read(join(plugin, 'skills', planner, 'SKILL.md')), /\/afx-qa:agent-led-acceptance\b/);
  }
  assert.ok(!readdirSync(join(root, 'skills/agenticflowx')).includes(entry));
});

async function start(t, args) {
  const app = spawn(process.execPath, ['examples/agent-led-acceptance/server.mjs', ...args],
    { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
  const closed = once(app, 'close');
  t.after(async () => {
    if (app.exitCode === null && app.signalCode === null) app.kill();
    await closed;
  });
  const lines = createInterface({ input: app.stdout });
  const { value } = await lines[Symbol.asyncIterator]().next();
  assert.match(value ?? '', /^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]+\/$/);
  return { app, closed, url: value };
}

for (const broken of [false, true]) {
  test(broken ? 'false acknowledgement loses the edit' : 'Save persists and Cancel discards',
    { timeout: 10000 }, async t => {
      const { app, closed, url } = await start(t, broken ? ['--broken'] : []);
      const response = await fetch(url);
      assert.equal(response.headers.get('referrer-policy'), 'same-origin');
      const initial = await response.text();
      assert.match(initial, /RoomLedger/);
      assert.match(initial, /<button[^>]*>Save<\/button>/);
      assert.match(initial, /<button[^>]*>Cancel<\/button>/);
      const edit = (action, note, origin = new URL(url).origin) => fetch(new URL(action, url), {
        method: 'POST', headers: { origin }, body: new URLSearchParams({ note }), redirect: 'manual',
      });
      for (const origin of ['null', 'https://example.invalid']) {
        assert.equal((await edit('save', 'Wrong origin', origin)).status, 403);
      }
      assert.equal(await (await fetch(url)).text(), initial);
      assert.equal((await edit('save', '')).status, 400);
      const saved = await edit('save', 'Blue <lamp> & chair');
      assert.equal(saved.status, 303);
      const receipt = await (await fetch(new URL(saved.headers.get('location'), url))).text();
      assert.match(receipt, /Saved/);
      const after = await (await fetch(url)).text();
      if (broken) assert.equal(after, initial);
      else assert.match(after, /Blue &lt;lamp&gt; &amp; chair/);
      assert.equal((await edit('cancel', 'Discard me')).status, 303);
      assert.equal(await (await fetch(url)).text(), after);
      assert.equal((await fetch(new URL('/wrong-target', url))).status, 404);
      assert.ok(app.kill('SIGTERM'));
      const [code] = await closed;
      // Windows terminates the process directly instead of delivering SIGTERM.
      if (process.platform !== 'win32') assert.equal(code, 0);
      await assert.rejects(fetch(url), /fetch failed/);
    });
}

for (const variant of ['A', 'B', 'C']) {
  test('review ' + variant + ' exposes a matched mobile journey', { timeout: 10000 }, async t => {
    const { url } = await start(t, ['--review', variant]);
    const initial = await (await fetch(url)).text();
    assert.match(initial, /Save room note/);
    assert.match(initial, /<nav[^>]*>.*href="#note"/);
    assert.equal(initial.includes('href="#note"><svg'), variant !== 'C');
    assert.equal(initial.includes('id="save"><svg'), variant !== 'B');
    assert.equal(initial.includes('#save { padding: 0'), variant !== 'A');
    assert.equal(initial.includes('>Continue<'), variant === 'B');
    const response = await fetch(new URL('save', url), {
      method: 'POST', headers: { origin: new URL(url).origin },
      body: new URLSearchParams({ note: 'Room facing the park' })
    });
    const receipt = await response.text();
    assert.match(receipt, /Saved/);
    assert.equal(receipt.includes('class="message"'), variant === 'B');
    assert.equal((await (await fetch(url)).text()).includes('Room facing the park'), variant !== 'B');
  });
}
