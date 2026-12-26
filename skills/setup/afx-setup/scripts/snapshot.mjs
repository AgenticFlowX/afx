import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const here = fileURLToPath(new URL('.', import.meta.url))
const bootstrap = ['SKILL.md', 'scripts/snapshot.mjs', 'scripts/setup.mjs']

// Pin one Git tree. Never copy working files or home directories from the source machine.
export function snapshot(cwd) {
  assert(!process.env.GIT_DIR && !process.env.GIT_WORK_TREE, 'Clear Git repository overrides first')
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' })
  assert(!git('rev-parse', '--show-prefix').trim(), 'Select the root of a trusted AFX checkout')
  const source = git('rev-parse', 'HEAD').trim()
  const resources = JSON.parse(git('show', source + ':scripts/plugin-resources.json'))
  const helper = 'examples/agent-capacity/capacity.mjs'
  const entries = git('ls-tree', '-r', source, '--', 'skills', helper).trimEnd().split('\n')
  const input = entries.map(line => {
    const match = /^100644 blob ([a-f0-9]+)\t(.+)$/.exec(line)
    assert(match, 'Expected regular Git files only')
    return match[1]
  }).join('\n') + '\n'
  const bytes = execFileSync('git', ['cat-file', '--batch'], {
    cwd, input, maxBuffer: 16 * 1024 * 1024
  })
  let offset = 0
  const files = {}
  for (const entry of entries) {
    const path = entry.split('\t')[1]
    const start = bytes.indexOf(10, offset) + 1
    const length = Number(bytes.toString('ascii', offset, start).split(' ')[2])
    const content = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(start, start + length))
    offset = start + length + 1
    if (path === helper) files['capacity.mjs'] = content
    else {
      const [, pack, name, ...parts] = path.split('/')
      const file = parts.join('/')
      assert(file === 'SKILL.md' || resources[pack + '/' + name]?.includes(file), 'Unlisted file ' + path)
      const key = name + '/' + file
      assert(!Object.hasOwn(files, key), 'Duplicate ' + key)
      files[key] = file === 'SKILL.md' ? content.replace(/^<!-- @afx:\/?provider-commands -->\r?\n/gm, '') : content
    }
  }
  for (const [dir, paths] of Object.entries(resources)) {
    for (const path of paths) assert(Object.hasOwn(files, dir.split('/')[1] + '/' + path), 'Missing ' + path)
  }
  // A standalone bootstrap can also install from releases predating this opt-in skill.
  if (!files['afx-setup/SKILL.md']) {
    for (const file of bootstrap) files['afx-setup/' + file] = readFileSync(resolve(here, '..', file), 'utf8')
  }
  for (const file of bootstrap) assert(files['afx-setup/' + file], 'Incomplete setup skill')
  assert(files['afx-help/SKILL.md'] && files['afx-agent-led-acceptance/SKILL.md'], 'Expected AFX with agent-led QA')
  return { source, files, checkout: cwd }
}
