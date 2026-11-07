#!/usr/bin/env node
// Read-only CLI fallback; validates context offline before bounded source reads.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const excluded = new Set([".git", ".afx", "node_modules", "vendor", "dist", "build", "target", ".cache", ".next", "coverage"]);
const allowed = (file) => typeof file === "string" && file.length > 0 && !/[\\:\u0000-\u001f]/.test(file) && !path.posix.isAbsolute(file) && !file.split("/").some((part) => part === "." || part === ".." || excluded.has(part)) && !/(^|\/)(\.env(?:\..*)?|credentials(?:\..*)?|auth\.json|id_(?:rsa|ed25519)|.*\.(?:pem|key|p12))$/i.test(file);
const hash = (bytes) => `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
async function bounded(file, limit = 2 * 1024 * 1024) {
  const info = await lstat(file);
  if (!info.isFile() || info.isSymbolicLink() || info.size > limit) throw new Error("Unbounded or symbolic file.");
  return readFile(file);
}
async function main(args) {
  if (args[0] !== "check" && args[0] !== "sync") throw new Error("Supported CLI operation: blueprint check --blueprint <folder> --code-root <checkout> --json. Update/Rebuild/Apply/Sprint require a capable host.");
  const flags = args.slice(1);
  const selected = flags[flags.indexOf("--blueprint") + 1];
  if (!selected || flags.indexOf("--blueprint") < 0) throw new Error("Choose an explicit Blueprint root.");
  await bounded(selected.endsWith(".json") ? selected : path.join(selected, "blueprint.json"));
  const context = JSON.parse(execFileSync(process.execPath, [path.join(root, "scripts/blueprint-context.mjs"), ...flags], { encoding: "utf8", maxBuffer: 2 * 1024 * 1024 }));
  const manifest = JSON.parse(await bounded(path.join(context.blueprintRoot, "blueprint.json")));
  if (manifest.schemaVersion !== 3 || !manifest.model) throw new Error("CLI change checking requires a saved v3 model; legacy reading remains available through afx-cli context.");
  const model = manifest.model;
  if (manifest.id !== context.blueprintId || manifest.revision !== context.blueprintRevision || model.blueprintId !== context.blueprintId || model.modelRevisionId !== context.modelRevisionId || model.repositoryId !== context.repositoryId || !Array.isArray(model.investigation?.evidence) || !Array.isArray(model.investigation?.inventory)) throw new Error("Invalid model identity or evidence.");
  let files;
  try { files = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", context.codeRoot, "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8", maxBuffer: 2 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }).split("\0").filter(Boolean); }
  catch {
    files = [];
    const walk = async (relative, depth) => {
      if (depth > 12 || files.length >= 5000) return;
      for (const entry of await readdir(path.join(context.codeRoot, relative), { withFileTypes: true })) {
        const file = relative ? `${relative}/${entry.name}` : entry.name;
        if (!allowed(file) || entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) await walk(file, depth + 1);
        else if (entry.isFile()) files.push(file);
        if (files.length >= 5000) break;
      }
    };
    await walk("", 0);
  }
  files = [...new Set(files)].filter(allowed).sort().slice(0, 5000);
  const result = { blueprintId: context.blueprintId, modelRevisionId: context.modelRevisionId, changed: [], missing: [], added: files.filter((file) => !model.investigation.inventory.includes(file)), current: [], unknown: [], modelCalls: 0, artifactWrites: 0, note: "Saved evidence comparison, not complete architectural verification." };
  const cited = new Set();
  for (const evidence of model.investigation.evidence) {
    if (!allowed(evidence.path)) { result.unknown.push(evidence.path); continue; }
    cited.add(evidence.path);
    if (!files.includes(evidence.path)) { result.missing.push(evidence.path); continue; }
    try {
      const file = await realpath(path.join(context.codeRoot, evidence.path));
      const relative = path.relative(context.codeRoot, file);
      if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error("Source escape.");
      (hash(await bounded(file, 1024 * 1024)) === evidence.contentHash ? result.current : result.changed).push(evidence.path);
    } catch { result.unknown.push(evidence.path); }
  }
  result.unknown.push(...files.filter((file) => !cited.has(file) && !result.added.includes(file)));
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}
main(process.argv.slice(2)).catch((error) => { process.stderr.write(`AFX Blueprint: ${error.message}\n`); process.exitCode = 2; });
