// Rebuild discovery metadata from canonical skills; preserve established per-skill policy defaults.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skills = path.join(root, "skills/agenticflowx");
const target = path.join(skills, "afx-help/references/commands.json");
const catalog = JSON.parse(readFileSync(target, "utf8"));
const existing = new Map(catalog.skills.map((entry) => [entry.id, entry]));
catalog.generatedBy = "scripts/build-command-catalog.mjs from canonical SKILL.md frontmatter";
catalog.skills = readdirSync(skills, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => {
  const text = readFileSync(path.join(skills, name, "SKILL.md"), "utf8").split("---")[1];
  const field = (key) => text.match(new RegExp(`^\\s*${key}:\\s*(.+)$`, "m"))?.[1].trim().replace(/^"(.*)"$/, "$1");
  const hint = field("afx-argument-hint") ?? "";
  return { ...existing.get(name), id: name, description: field("description"), subcommands: hint.replace(/[\[\]]/g, "").split("|").map((value) => value.trim().split(/\s+/)[0]).filter(Boolean), argumentHint: hint, mutationClass: field("afx-mutation-class") ?? existing.get(name)?.mutationClass ?? "read", contextProfile: field("afx-context-profile") ?? existing.get(name)?.contextProfile ?? "targeted", owner: field("afx-owner"), tags: (field("afx-tags") ?? "").split(",").filter(Boolean) };
}).sort((a, b) => a.id.localeCompare(b.id));
const generated = `${JSON.stringify(catalog, null, 2)}\n`;
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8") !== generated) throw new Error("Command catalog differs from canonical frontmatter. Rebuild it before distribution.");
} else writeFileSync(target, generated);
