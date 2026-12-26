#!/usr/bin/env node
// build-plugins — assemble the self-hosted Claude Code marketplace from source.
// Reads packs/*.yaml + skills.json and writes committed output:
//   .claude-plugin/marketplace.json   one marketplace ("afx") listing every pack plugin
//   plugins/<plugin>/                 one plugin dir per pack (.claude-plugin/plugin.json + skills/)
// Source of truth stays skills/ + packs/; plugins/ is generated — never edit by hand.
// AFX-authored skills only are bundled; upstream-referenced skills are not re-bundled.
// Self-contained (Node stdlib only).
//
// Usage: node scripts/build-plugins.mjs [--out <dir>]   (--out overrides the output root; default repo root)

import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync, mkdirSync, cpSync, lstatSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const outIdx = process.argv.indexOf('--out');
const OUT_ROOT = outIdx !== -1 ? join(ROOT, process.argv[outIdx + 1]) : ROOT;
const PLUGINS_DIR = join(OUT_ROOT, 'plugins');

const catalog = JSON.parse(readFileSync(join(ROOT, 'skills.json'), 'utf8'));
const version = catalog.version || '0.0.0';
const AUTHOR = { name: 'AgenticFlowX', email: 'noreply@agenticflowx.dev' };
const REPO_URL = 'https://github.com/AgenticFlowX/afx';
const SUPPORT_URL = `${REPO_URL}/issues`;
const PRIVACY_POLICY_URL = `${REPO_URL}/blob/main/PRIVACY.md`;
const MARKETPLACE_NAME = 'afx';
const LICENSE = readFileSync(join(ROOT, 'LICENSE'), 'utf8');
// The core workflow pack; listed first, add-ons after it.
const MAIN_PLUGIN = 'afx';

// Minimal parse of a pack yaml: name/description/category + every AFX-authored include block.
function parsePack(file) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const top = k => (lines.find(l => l.startsWith(k + ':')) || '').split(':').slice(1).join(':').trim();
  const pack = {
    name: top('name'),
    // Optional override; defaults to the afx-pack-<x> → afx-<x> derivation below.
    pluginName: top('plugin-name'),
    description: top('description'),
    category: top('category'),
    afxIncludes: [],
  };
  // Capture all AgenticFlowX/afx include blocks. A pack may compose skills from
  // multiple source paths (for example, Architect uses skills/architect + skills/dev).
  let current = null;
  for (const raw of lines) {
    const l = raw.trim();
    if (l.startsWith('- repo:')) {
      current = l.split('#')[0].trim() === '- repo: AgenticFlowX/afx' ? { path: null, items: [] } : null;
      if (current) pack.afxIncludes.push(current);
      continue;
    }
    if (current && l.startsWith('path:')) { current.path = l.slice('path:'.length).trim(); continue; }
    if (current && l.startsWith('- ') && !l.startsWith('- repo:')) current.items.push(l.slice(2).split('#')[0].trim());
  }
  return pack;
}

// Collect keywords from a skill's frontmatter `afx-tags: "a,b,c"` metadata line.
function skillTags(skillMdPath) {
  const match = readFileSync(skillMdPath, 'utf8').match(/^\s*afx-tags:\s*"([^"]*)"/m);
  return match ? match[1].split(',').map(t => t.trim()).filter(Boolean) : [];
}

const packFiles = readdirSync(join(ROOT, 'packs')).filter(f => /^afx-pack-.*\.yaml$/.test(f));

// ── Command rewriting ────────────────────────────────────────────────────────
// Source skills carry an `afx-` prefix because afx-cli installs them into a flat
// provider namespace where the prefix IS the namespace. Plugins namespace by
// plugin name already, so the prefix is stripped: afx-spec → /afx:spec.
// Every cross-reference in skill bodies (~1.2k of them) is rewritten to match,
// so a plugin user is never told to run a command that does not exist for them.
const exposedName = skill => skill.replace(/^afx-/, '');

const parsedPacks = packFiles.map(pf => {
  const pack = parsePack(join(ROOT, 'packs', pf));
  pack.pluginName = pack.pluginName || pack.name.replace(/^afx-pack-/, 'afx-');
  pack.declared = pack.afxIncludes.flatMap(inc => inc.items.map(skill => ({ skill, path: inc.path })));
  return pack;
});

// skill → "/plugin:name". A skill shipped by several packs (afx-hello, and
// afx-architecture-patterns) resolves to the core plugin when it is a member,
// since that is the pack a reader is most likely to have installed.
const COMMANDS = {};
for (const pack of parsedPacks) {
  for (const { skill } of pack.declared) {
    const preferred = COMMANDS[skill] && COMMANDS[skill].plugin === MAIN_PLUGIN;
    if (!preferred) COMMANDS[skill] = { plugin: pack.pluginName, command: `/${pack.pluginName}:${exposedName(skill)}` };
  }
}

// Match only invocable command forms: `/afx-task`, `` `/afx-spec` ``, `| /afx-adr |`.
// The lookbehind/lookahead reject path and URL contexts so
// `skills/agenticflowx/afx-spec/SKILL.md` and `.../main/afx-cli` are left intact.
const COMMAND_RE = /(?<![\w/.-])\/afx-([a-z][a-z0-9-]*)(?![\w/.-])/g;
// .mjs is included for helper scripts that assert on command strings. Rewriting is
// map-driven and position-guarded, so only real command tokens change.
const REWRITABLE = /\.(md|ya?ml|txt|json|mjs)$/i;

// Skills load each other's templates by relative directory (`../afx-spec/assets/…`).
// Those directories are renamed too, so the paths must follow or template reads fail.
// Both forms below are anchored so repo paths like `skills/agenticflowx/afx-spec/`
// can never match — only sibling (`../afx-x/`) and bare (`` `afx-x/assets/ ``) refs.
const SIBLING_DIR_RE = /((?:\.\.\/)+)afx-([a-z][a-z0-9-]*)\//g;
const BARE_DIR_RE = /(?<![\w/.-])afx-([a-z][a-z0-9-]*)\//g;

function rewriteCommands(text) {
  return text
    .replace(COMMAND_RE, (match, name) => {
      const target = COMMANDS[`afx-${name}`];
      return target ? target.command : match; // unknown (e.g. /afx-cli) stays as written
    })
    .replace(SIBLING_DIR_RE, (match, up, name) => (COMMANDS[`afx-${name}`] ? `${up}${name}/` : match))
    .replace(BARE_DIR_RE, (match, name) => (COMMANDS[`afx-${name}`] ? `${name}/` : match));
}

function rewriteTree(dir, counter) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) { rewriteTree(full, counter); continue; }
    if (!REWRITABLE.test(entry.name)) continue;
    const before = readFileSync(full, 'utf8');
    let after = rewriteCommands(before);
    if (entry.name === 'SKILL.md') {
      after = after
        // Strip installer-only command markers.
        .replace(/^<!-- @afx:\/?provider-commands -->\n?/gm, '')
        // Frontmatter name drives the plugin:skill address.
        .replace(/^(name:\s*)afx-([a-z0-9-]+)\s*$/m, (_m, key, rest) => `${key}${rest}`)
        // Plugin shell calls use normal Claude approvals; afx-cli policy stays canonical.
        .replace(/^allowed-tools: ([^\r\n]+)$/m, (_m, tools) => `allowed-tools: ${tools.split(/\s+/).filter(tool => tool !== 'Bash').join(' ')}`);
    }
    if (after !== before) { writeFileSync(full, after); counter.files++; }
  }
}

/**
 * Keep each installed/submitted folder useful without the enclosing repository.
 * @see docs/specs/afx-packs/spec.md [FR-25]
 * @see https://claude.com/docs/plugins/pre-submission-checklist
 */
function pluginReadme(plugin, declared) {
  const commands = declared.map(({ skill }) => `- \`/${plugin.name}:${exposedName(skill)}\``).join('\n');
  const gettingStarted = plugin.name === MAIN_PLUGIN
    ? 'Start with `/afx:hello` to verify the install. In a new project, use `/afx:scaffold init` to create the optional AFX configuration and document directories. Node.js 18+ enables the bundled document query helpers; targeted search remains available without Node.js.'
    : 'This role pack can be used alongside `afx@afx`, the core spec-driven workflow plugin. Install the core plugin when you also want its specification, design, task, and session commands. Role pack commands use their own plugin namespace, as listed below.';
  return `# AgenticFlowX — ${plugin.name}

${plugin.description}

This plugin contains AgenticFlowX skills for AI-assisted software development. The skills provide instructions and reference material for work in your project; they do not install the AFX command-line tool or the VS Code extension. The complete skill files and their supporting resources are included in this folder.

## Install in Claude Code

\`\`\`text
/plugin marketplace add AgenticFlowX/afx
/plugin install ${plugin.name}@${MARKETPLACE_NAME}
\`\`\`

Restart Claude Code or run \`/reload-plugins\` after installation. The install command uses user scope by default; select project scope only when you want this plugin enabled for a particular project. The afx-cli installer remains available for Codex, Copilot, and compatible coding agents alongside this plugin. Avoid loading duplicate copies of the same skills into one agent.

${gettingStarted}

## Skills

${commands}

## Data handling and external services

Skills can read project files and write local artifacts containing participant names, account handles, or contributor information. AFX operates no hosted backend for these plugins and retains no project data on an AFX service. Your workspace, repository history, agent host, and any external services have their own storage and retention controls.

When you request task synchronization, Git operations, or a release, the agent may send issue content, commits, tags, release notes, and assets to GitHub using your existing authentication. Research may send queries through your host's browser or connected services; project commands may contact services configured by your project. Follow the host's permission controls and review content before approving transfers. See the [privacy and data-handling statement](${PRIVACY_POLICY_URL}) for details.

For help, use [AFX support](${SUPPORT_URL}). Do not include secrets or sensitive personal data in public issues.

## Source and license

Maintained by [AgenticFlowX](${REPO_URL}). See the [project documentation](${REPO_URL}#readme) for the workflow and other supported agents. This plugin is distributed under the ${plugin.license} license; see [LICENSE](LICENSE) in this folder.
`;
}

// Validate every input before clearing previous output. A working checkout can
// contain drafts or local configuration even when the Git index is clean.
const resources = JSON.parse(readFileSync(join(ROOT, 'scripts/plugin-resources.json'), 'utf8'));
function checkDirectory(path) {
  if (!lstatSync(path).isDirectory()) throw Error('Unexpected skill input: ' + path);
}
function inspectSkill(path, skill) {
  if (!/^skills\/[a-z0-9-]+\/$/.test(path) || !/^afx-[a-z0-9-]+$/.test(skill)) {
    throw Error('Invalid skill source: ' + path + skill);
  }
  checkDirectory(join(ROOT, 'skills'));
  checkDirectory(join(ROOT, path));
  const src = join(ROOT, path, skill);
  const expected = new Set(['SKILL.md', ...(resources[path.slice(7) + skill] ?? [])]);
  function walk(prefix) {
    const dir = join(src, prefix);
    checkDirectory(dir);
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = prefix + entry.name;
      if (entry.isDirectory() && !prefix && ['assets', 'references', 'scripts'].includes(file)) {
        walk(file + '/');
      } else if (!entry.isFile() || !expected.delete(file)) {
        throw Error('Unexpected skill input: ' + path + skill + '/' + file);
      }
    }
  }
  walk('');
  if (expected.size) throw Error('Missing skill resources for ' + skill + ': ' + [...expected].join(', '));
}
for (const pack of parsedPacks) {
  if (!/^afx(?:-[a-z0-9-]+)?$/.test(pack.pluginName)) throw Error('Invalid plugin name: ' + pack.pluginName);
  for (const { path, skill } of pack.declared) inspectSkill(path, skill);
}

rmSync(PLUGINS_DIR, { recursive: true, force: true });
mkdirSync(PLUGINS_DIR, { recursive: true });

const built = [];
const listings = [];
const rewriteStats = { files: 0 };
for (const pack of parsedPacks) {
  const declared = pack.declared;
  if (declared.length === 0) { console.error(`skip ${pack.name}: no AFX-authored skills`); continue; }
  const pluginName = pack.pluginName;
  const pluginDir = join(PLUGINS_DIR, pluginName);
  const skillsDir = join(pluginDir, 'skills');
  mkdirSync(join(pluginDir, '.claude-plugin'), { recursive: true });
  cpSync(join(ROOT, 'assets/agenticflow_icon.png'), join(pluginDir, '.claude-plugin/icon.png'));
  mkdirSync(skillsDir, { recursive: true });

  let copied = 0, missing = [];
  const keywords = new Set(['afx', 'agenticflowx']);
  for (const { skill, path } of declared) {
    if (!path) { missing.push(`${skill} (missing source path)`); continue; }
    const src = join(ROOT, path, skill);
    if (!existsSync(join(src, 'SKILL.md'))) { missing.push(`${path}${skill}`); continue; }
    const destination = join(skillsDir, exposedName(skill));
    mkdirSync(destination, { recursive: true });
    for (const file of ['SKILL.md', ...(resources[path.slice(7) + skill] ?? [])]) {
      const target = join(destination, file);
      mkdirSync(dirname(target), { recursive: true });
      cpSync(join(src, file), target);
    }
    rewriteTree(destination, rewriteStats);
    for (const tag of skillTags(join(destination, 'SKILL.md'))) keywords.add(tag);
    copied++;
  }

  const runtimeNote = pack.name === 'afx-pack-agenticflowx'
    ? '. Node.js 18+ enables optional structured document queries; targeted-search fallback remains available.'
    : '';
  const listingDescription = pack.description + runtimeNote;
  const plugin = {
    name: pluginName,
    version,
    description: listingDescription,
    author: AUTHOR,
    homepage: `${REPO_URL}#readme`,
    repository: REPO_URL,
    license: catalog.license || 'MIT',
    keywords: [...keywords].slice(0, 12),
    skills: './skills/',
  };
  writeJson(join(pluginDir, '.claude-plugin', 'plugin.json'), plugin);
  writeFileSync(join(pluginDir, 'README.md'), pluginReadme(plugin, declared));
  writeFileSync(join(pluginDir, 'LICENSE'), LICENSE);
  listings.push({
    name: pluginName,
    source: `./plugins/${pluginName}`,
    description: listingDescription,
    author: { name: AUTHOR.name },
    category: pack.category,
    keywords: plugin.keywords,
  });
  built.push({ plugin: pluginName, skills: copied, missing });
  console.error(`built ${pluginName}: ${copied} skills${missing.length ? ' (missing: ' + missing.join(', ') + ')' : ''}`);
}

// Main pack first, add-ons after (alphabetical from readdir order).
listings.sort((a, b) => (a.name === MAIN_PLUGIN ? -1 : b.name === MAIN_PLUGIN ? 1 : a.name.localeCompare(b.name)));
const marketplace = {
  name: MARKETPLACE_NAME,
  owner: AUTHOR,
  metadata: {
    description: `AgenticFlowX (AFX) — spec-driven development skills for AI coding agents. "${MAIN_PLUGIN}" is the core workflow pack; the rest are role add-ons.`,
    version,
  },
  plugins: listings,
};
writeJson(join(OUT_ROOT, '.claude-plugin', 'marketplace.json'), marketplace);

function writeJson(p, o) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(o, null, 2) + '\n'); }

// Cross-pack drift guard: a skill name shared by multiple packs (e.g. afx-hello in
// starter + agenticflowx) MUST have identical source content. afx-cli protects the
// recorded owner in its flat provider namespace, and may transfer that ownership
// when a pack is removed.
const byName = {};
for (const pack of parsedPacks) {
  for (const include of pack.afxIncludes) {
    if (!include.path) continue;
    for (const skill of include.items) {
      const md = join(ROOT, include.path, skill, 'SKILL.md');
      if (!existsSync(md)) continue;
      (byName[skill] ||= []).push({ pack: pack.name, content: readFileSync(md, 'utf8') });
    }
  }
}
const drift = Object.entries(byName)
  .filter(([, copies]) => copies.length > 1 && new Set(copies.map(c => c.content)).size > 1)
  .map(([name, copies]) => ({ skill: name, packs: copies.map(c => c.pack) }));
const missingSkills = built.filter(result => result.missing.length > 0);
if (missingSkills.length || drift.length) {
  for (const result of missingSkills) console.error(`MISSING: ${result.plugin}: ${result.missing.join(', ')}`);
  for (const d of drift) console.error(`DRIFT: skill "${d.skill}" differs across packs ${d.packs.join(', ')} — content must be byte-identical`);
  process.stdout.write(JSON.stringify({ out: OUT_ROOT, built, missingSkills, drift }, null, 2) + '\n');
  process.exit(1);
}

console.error(`rewrote commands in ${rewriteStats.files} files`);
process.stdout.write(JSON.stringify({
  out: OUT_ROOT,
  marketplace: MARKETPLACE_NAME,
  plugins: listings.map(l => l.name),
  rewrittenFiles: rewriteStats.files,
  built,
}, null, 2) + '\n');
