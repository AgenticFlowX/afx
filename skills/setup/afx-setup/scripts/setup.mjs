import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync,
  renameSync, symlinkSync, unlinkSync, writeFileSync
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { snapshot } from './snapshot.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const home = realpathSync(homedir())
const state = join(home, '.local/share/afx')
const releases = join(state, 'releases')
const last = join(state, 'portable-last.json')
const pending = join(state, 'portable-pending.json')
const hash = data => createHash('sha256').update(data).digest('hex')
const stat = path => lstatSync(path, { throwIfNoEntry: false })
const read = path => {
  assert(stat(path)?.isFile(), 'Expected a regular file at ' + path)
  return readFileSync(path, 'utf8')
}
const write = (path, data) => writeFileSync(path, data, { flag: 'wx', mode: 0o600 })
const skillName = /^afx-[a-z0-9]+(?:-[a-z0-9]+)*$/
const releaseName = /^(?:portable-[a-f0-9]{64}|\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z)$/

function directory(path, create = false) {
  if (path === home) return
  assert(dirname(path) !== path, 'Outside home')
  directory(dirname(path), create)
  const info = stat(path)
  if (info) assert(info.isDirectory(), 'Expected a real directory at ' + path)
  else if (create) mkdirSync(path, { mode: 0o700 })
}

function sourceRoot(explicit) {
  if (explicit) return resolve(explicit)
  // Installed scripts resolve through the link into a release. Never trust the caller's cwd.
  const release = resolve(here, '../..')
  if (dirname(release) === releases && releaseName.test(basename(release))) {
    const { checkout } = JSON.parse(read(join(release, 'manifest.json')))
    assert(checkout, 'Specify --source with a trusted AFX checkout')
    return checkout
  }
  const root = resolve(here, '../../../..')
  assert(here === join(root, 'skills/setup/afx-setup/scripts/'), 'Specify --source with a trusted AFX checkout')
  return root
}

function inventory({ source, files }) {
  assert(/^[a-f0-9]{40}$/.test(source) && files['capacity.mjs'], 'Invalid snapshot')
  const skills = {}
  const keys = new Set()
  for (const [path, data] of Object.entries(files)) {
    if (path === 'capacity.mjs') continue
    const [name, ...rest] = path.split('/')
    const file = rest.join('/')
    assert(skillName.test(name) && /^(?:SKILL\.md|(?:references|assets|scripts)\/[a-z0-9-]+\.(?:md|mjs|json|yaml))$/.test(file),
      'Invalid skill path ' + path)
    assert(!keys.has(path.toLowerCase()), 'Duplicate path')
    keys.add(path.toLowerCase())
    skills[name] ??= {}
    skills[name][file] = hash(data)
  }
  assert(keys.size && Object.values(skills).every(files => files['SKILL.md']), 'Missing SKILL.md')
  return skills
}

function fingerprints(dir, prefix = '') {
  const found = {}
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    const file = prefix + entry.name
    if (entry.isDirectory()) Object.assign(found, fingerprints(path, file + '/'))
    else {
      assert(entry.isFile(), 'Unexpected link or device at ' + path)
      found[file] = hash(readFileSync(path))
    }
  }
  return found
}

function verify(id, name) {
  assert(releaseName.test(id) && skillName.test(name), 'Unknown release or skill')
  const dir = join(releases, id, name)
  directory(dir)
  const manifest = id.startsWith('portable-') ? join(releases, id, 'manifest.json')
    : join(state, 'backups', id, 'links.json')
  directory(dirname(manifest))
  const expected = JSON.parse(read(manifest)).files[name]
  assert(expected?.['SKILL.md'] && isDeepStrictEqual(expected, fingerprints(dir)), 'Modified skill ' + dir)
  return expected
}

function prepare(id, payload, skills) {
  const dir = join(releases, id)
  directory(dir)
  if (!stat(dir)) {
    mkdirSync(dir, { mode: 0o700 })
    for (const [file, data] of Object.entries(payload.files)) {
      const path = join(dir, file)
      directory(dirname(path), true)
      write(path, data)
    }
    write(join(dir, 'manifest.json'), JSON.stringify({ source: payload.source, checkout: payload.checkout, files: skills }))
  }
  for (const [name, expected] of Object.entries(skills)) {
    assert(isDeepStrictEqual(verify(id, name), expected), 'Release mismatch')
  }
  assert(read(join(dir, 'capacity.mjs')) === payload.files['capacity.mjs'], 'Modified capacity helper')
}

function current(path) {
  directory(dirname(path))
  const info = stat(path)
  if (!info) return null
  assert(info.isSymbolicLink(), 'Existing local copy at ' + path)
  const target = readlinkSync(path).replace(/^\\\\\?\\/, '')
  const id = basename(dirname(target))
  assert(releaseName.test(id) && target === join(releases, id, basename(path)), 'Unmanaged link at ' + path)
  return id
}

function targets(provider) {
  const roots = []
  if (provider !== '--claude') {
    assert(!process.env.CODEX_HOME || resolve(process.env.CODEX_HOME) === join(home, '.codex'), 'Custom CODEX_HOME')
    const active = ['.agents', '.codex'].filter(root => {
      const dir = join(home, root, 'skills')
      directory(dir)
      return stat(dir) && readdirSync(dir).some(name => skillName.test(name))
    })
    assert(active.length < 2, 'AFX exists in both Codex locations. Review duplicates first.')
    roots.push(active[0] ?? '.agents')
  }
  if (provider !== '--codex') {
    assert(!process.env.CLAUDE_CONFIG_DIR || resolve(process.env.CLAUDE_CONFIG_DIR) === join(home, '.claude'),
      'Custom CLAUDE_CONFIG_DIR')
    roots.push('.claude')
  }
  return roots
}

function replace({ path, from, to }) {
  const full = join(home, path)
  const link = id => symlinkSync(join(releases, id, basename(path)), full, process.platform === 'win32' ? 'junction' : 'dir')
  directory(dirname(full), true)
  assert(current(full) === from, 'Link changed at ' + path)
  if (from) unlinkSync(full)
  try {
    if (to) link(to)
  } catch (error) {
    if (from && !stat(full)) link(from)
    throw error
  }
}

const reverse = changes => changes.toReversed().map(({ path, from, to }) => ({ path, from: to, to: from }))

function change(changes, undo) {
  assert(changes.length, 'Empty link plan')
  const paths = new Set()
  for (const { path, from, to } of changes) {
    assert(/^\.(agents|codex|claude)\/skills\/afx-[a-z0-9-]+$/.test(path) && !paths.has(path), 'Invalid link plan')
    paths.add(path)
    assert(current(join(home, path)) === from, 'Link changed at ' + path)
    if (from !== null) verify(from, basename(path))
    if (to !== null) verify(to, basename(path))
  }
  write(pending, JSON.stringify(changes, null, 2))
  const done = []
  try {
    for (const item of changes) {
      replace(item)
      done.push(item)
    }
    for (const { path, to } of changes) {
      assert(current(join(home, path)) === to, 'Could not confirm ' + path)
    }
    if (undo) unlinkSync(last)
    else renameSync(pending, last)
  } catch (error) {
    for (const item of reverse(done)) replace(item)
    throw error
  }
  if (undo) unlinkSync(pending)
  console.log((undo ? 'Restored ' : 'Updated ') + changes.length + ' links')
}

function audit(project, skills) {
  assert(stat(project)?.isDirectory(), 'Expected a project directory')
  let same = 0
  let inspect = 0
  for (const root of ['.agents', '.claude', '.codex']) {
    const dir = join(project, root, 'skills')
    for (const [name, expected] of Object.entries(skills)) {
      const path = join(dir, name)
      if (!stat(path)) continue
      try {
        if (isDeepStrictEqual(fingerprints(path), expected)) {
          same++
          continue
        }
      } catch { /* unreadable local copies require review too */ }
      console.log('Review ' + root + '/skills/' + name)
      inspect++
    }
  }
  console.log('Project copies matching ' + same + ', review ' + inspect)
  if (inspect) process.exitCode = 1
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { source: { type: 'string' }, project: { type: 'string' }, revision: { type: 'string' },
      codex: { type: 'boolean' }, claude: { type: 'boolean' } }
  })
  const [action = 'check'] = positionals
  const undo = action === 'rollback'
  assert(positionals.length <= 1 && ['check', 'apply', 'rollback'].includes(action)
    && !(values.codex && values.claude) && (!undo || !Object.keys(values).length)
    && (values.project === undefined || (values.project && action === 'check')), 'See afx-setup/SKILL.md for usage')
  const option = values.codex ? '--codex' : values.claude ? '--claude' : undefined
  directory(releases, action !== 'check')
  const lock = join(state, 'portable.lock')
  if (action !== 'check') write(lock, String(process.pid))
  try {
    assert(!stat(pending), 'Inspect unfinished link changes at ' + pending)
    if (stat(last)) assert(Array.isArray(JSON.parse(read(last))), 'Invalid rollback record')
    if (undo) {
      assert(stat(last), 'No setup update to roll back')
      return change(reverse(JSON.parse(read(last))), true)
    }
    const payload = snapshot(sourceRoot(values.source))
    if (values.revision !== undefined) assert(values.revision === payload.source, 'Workflow revision changed. Check again.')
    const skills = inventory(payload)
    const id = 'portable-' + hash(JSON.stringify([payload.checkout, payload.files]))
    console.log('Source ' + payload.checkout)
    console.log(Object.keys(skills).length + ' skills including setup, workflow revision ' + payload.source)
    if (values.project) audit(resolve(values.project), skills)
    const changes = []
    for (const root of targets(option)) {
      const start = changes.length
      for (const [name, expected] of Object.entries(skills)) {
        const path = root + '/skills/' + name
        const from = current(join(home, path))
        const matches = from && isDeepStrictEqual(verify(from, name), expected)
        const moved = name === 'afx-setup' && matches &&
          JSON.parse(read(join(releases, from, 'manifest.json'))).checkout !== payload.checkout
        if (!matches || moved) changes.push({ path, from, to: id })
      }
      const names = changes.slice(start).map(item => basename(item.path))
      console.log(root + '/skills: ' + names.length + ' pending' + (names.length ? ' (' + names.join(', ') + ')' : ''))
    }
    if (changes.length && action === 'apply') {
      prepare(id, payload, skills)
      change(changes, false)
      console.log('Snapshot ' + join(releases, id))
    }
  } finally {
    if (action !== 'check') unlinkSync(lock)
  }
}

try {
  main()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
