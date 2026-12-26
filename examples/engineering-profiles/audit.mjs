// Compare explicitly selected, trusted instruction files without printing their contents.
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('Supply the AGENTS.md, CLAUDE.md or SKILL.md files to compare.');
  process.exitCode = 2;
}

const seen = [];
for (const [index, file] of files.entries()) {
  const input = index + 1;
  let result;
  try {
    if (!['AGENTS.md', 'CLAUDE.md', 'SKILL.md'].includes(basename(file))) throw Error();
    const stat = statSync(file);
    if (!stat.isFile() || stat.size > 1024 * 1024) throw Error();
    const bytes = readFileSync(file);
    const match = seen.find(item => item.bytes.equals(bytes));
    result = !bytes.length ? 'empty' : match ? 'identical to ' + match.input :
      seen.some(item => item.bytes.length) ? 'different' : 'first';
    seen.push({ input, bytes });
  } catch (error) {
    result = error.code === 'ENOENT' ? 'missing' : 'unsupported or unreadable';
    process.exitCode = 1;
  }
  console.log(JSON.stringify({ input, result }));
}
