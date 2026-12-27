import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  readlinkSync, rmSync, symlinkSync, writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const entry = 'afx-setup/scripts/setup.mjs'
const cli = join(root, 'skills/setup', entry)
const read = path => readFileSync(path, 'utf8')

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'afx setup '))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const home = join(cwd, 'test home')
  mkdirSync(home)
  const env = { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: '', CLAUDE_CONFIG_DIR: '' }
  for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key]
  const run = (args, code = 0, file = cli) => {
    const result = spawnSync(process.execPath, [file, ...args], { cwd, env, encoding: 'utf8' })
    assert.equal(result.status, code, result.stdout + result.stderr)
    return result.stdout + result.stderr
  }
  return { cwd, home, run, env, codex: join(home, '.agents/skills'), claude: join(home, '.claude/skills') }
}

test('fresh install, repeated apply and rollback through the installed skill', t => {
  const { home, codex, claude, run } = fixture(t)
  assert.match(run([]), /pending/)
  assert.deepEqual(readdirSync(home), [])
  assert.match(run(['apply', '--revision', 'stale'], 1), /revision changed/)
  assert(!existsSync(codex))
  const revision = run(['check']).match(/workflow revision ([a-f0-9]+)/)[1]
  run(['apply', '--revision', revision])
  const installed = join(codex, entry)
  const names = readdirSync(codex)
  assert.deepEqual(names, readdirSync(claude))
  assert(names.includes('afx-agent-led-acceptance'))
  assert(names.includes('afx-agent-led-demo'))
  for (const name of names) assert.equal(readlinkSync(join(codex, name)), readlinkSync(join(claude, name)))
  assert.equal(read(join(claude, 'afx-setup/SKILL.md')), read(join(root, 'skills/setup/afx-setup/SKILL.md')))
  assert.doesNotMatch(read(join(codex, 'afx-tdd/SKILL.md')), /@afx:provider-commands/)
  assert.equal(read(join(claude, 'afx-git-workflow/scripts/tracker.mjs')), read(join(root, 'skills/dev/afx-git-workflow/scripts/tracker.mjs')))
  assert.match(run(['apply'], 0, installed), /0 pending/)
  run(['rollback'], 0, installed)
  assert.deepEqual(readdirSync(codex), [])
  assert.deepEqual(readdirSync(claude), [])
  assert.match(run(['rollback'], 1), /No setup update/)
})

test('transfer the setup folder alone, use a trusted source and undo one actual upgrade', t => {
  const { cwd, env, run, codex, claude } = fixture(t)
  const source = join(cwd, 'trusted source')
  const standalone = join(cwd, entry)
  cpSync(join(root, 'skills/setup/afx-setup'), join(cwd, 'afx-setup'), { recursive: true })
  mkdirSync(source)
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', ...args], { cwd: source, env })
  git('init', '-q')
  for (const path of ['skills', 'examples/agent-capacity/capacity.mjs', 'scripts/plugin-resources.json']) {
    cpSync(join(root, path), join(source, path), { recursive: true })
  }
  git('add', '.')
  git('commit', '-qm', 'fixture')
  run(['apply', '--codex', '--source', source], 0, standalone)
  const installed = join(codex, entry)
  const qa = 'afx-agent-led-acceptance'
  const before = readlinkSync(join(codex, qa))
  const changed = join(source, 'skills/qa', qa, 'SKILL.md')
  writeFileSync(changed, read(changed) + '\nFixture update\n')
  assert.match(run(['check', '--codex'], 0, installed), /0 pending/)
  git('commit', '-qam', 'fixture upgrade')
  assert.match(run(['apply', '--codex'], 0, installed), /Updated 1 links/)
  assert.match(read(join(codex, qa, 'SKILL.md')), /Fixture update/)
  run(['rollback'], 0, installed)
  assert.equal(readlinkSync(join(codex, qa)), before)
  assert(!existsSync(claude))
  writeFileSync(join(source, 'skills/qa', qa, 'private.txt'), 'never install')
  git('add', '.')
  git('commit', '-qm', 'unexpected file')
  assert.match(run(['apply', '--codex'], 1, installed), /Unlisted file/)
  assert.equal(readlinkSync(join(codex, qa)), before)
})

test('manual directories, redirected parents, ambiguous Codex roots and private edits stop writes', t => {
  const { cwd, home, codex, claude, run } = fixture(t)
  const manual = join(claude, 'afx-help')
  mkdirSync(manual, { recursive: true })
  writeFileSync(join(manual, 'SKILL.md'), 'keep this')
  assert.match(run(['apply'], 1), /Existing local copy/)
  assert(!existsSync(codex))
  assert.equal(read(join(manual, 'SKILL.md')), 'keep this')
  run(['apply', '--codex'])
  const doc = join(codex, 'afx-help/SKILL.md')
  writeFileSync(doc, 'edited')
  assert.match(run(['rollback'], 1), /Modified skill/)
  assert.equal(read(doc), 'edited')
  assert(existsSync(join(codex, entry)))
  symlinkSync(cwd, join(home, '.codex'), process.platform === 'win32' ? 'junction' : 'dir')
  assert.match(run(['apply', '--codex'], 1), /real directory/)
})

test('read-only project comparison, lock, interrupted operation and duplicate homes', t => {
  const { cwd, home, run, codex } = fixture(t)
  const local = join(cwd, '.agents/skills/afx-help')
  mkdirSync(local, { recursive: true })
  writeFileSync(join(local, 'SKILL.md'), 'private content')
  const report = run(['check', '--project', cwd], 1)
  assert.match(report, /Review .agents\/skills\/afx-help/)
  assert.doesNotMatch(report, /private content/)
  assert.equal(read(join(local, 'SKILL.md')), 'private content')
  assert.deepEqual(readdirSync(home), [])
  const state = join(home, '.local/share/afx')
  mkdirSync(state, { recursive: true })
  writeFileSync(join(state, 'portable.lock'), 'busy')
  assert.match(run(['apply'], 1), /portable.lock/)
  assert.equal(read(join(state, 'portable.lock')), 'busy')
  writeFileSync(join(state, 'portable-pending.json'), '[]')
  assert.match(run(['check'], 1), /unfinished/)
  assert(!existsSync(codex))
  const other = fixture(t)
  for (const root of ['.codex', '.agents']) mkdirSync(join(other.home, root, 'skills/afx-help'), { recursive: true })
  assert.match(other.run(['check'], 1), /both Codex locations/)
})
