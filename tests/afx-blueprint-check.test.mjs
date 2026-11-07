import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";

const exec = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
test("Blueprint CLI check is offline/read-only and never enters installer dispatch", async () => {
  const temporary = await mkdtemp(path.join(tmpdir(), "afx-blueprint-check-"));
  try {
    const artifact = path.join(temporary, "blueprint"); const code = path.join(temporary, "code");
    await mkdir(artifact); await mkdir(code);
    await writeFile(path.join(code, "main.ts"), "changed source\n");
    await writeFile(path.join(code, "new.ts"), "new file\n");
    await writeFile(path.join(code, ".env"), "IGNORED_SECRET=synthetic-test-value\n");
    const manifest = JSON.parse(await readFile(path.join(root, "assets/contracts/blueprint/examples/blueprint-v3.json"), "utf8"));
    manifest.model = { kind: "afx-blueprint-model", schemaVersion: 3, blueprintId: manifest.id, repositoryId: manifest.repositories[0].id, modelRevisionId: "00000000-0000-4000-8000-000000000005", baseline: {}, entities: [], claims: [], relationships: [], commands: [], flows: [], investigation: { inventory: ["main.ts", "gone.ts"], evidence: [{ path: "main.ts", contentHash: `sha256:${createHash("sha256").update("old source\n").digest("hex")}` }, { path: "gone.ts", contentHash: `sha256:${"a".repeat(64)}` }] } };
    const bytes = JSON.stringify(manifest);
    await writeFile(path.join(artifact, "blueprint.json"), bytes); await writeFile(path.join(artifact, "blueprint.md"), "User notes\n");
    const result = await exec("bash", [path.join(root, "afx-cli"), "blueprint", "check", "--blueprint", artifact, "--code-root", code, "--json"]);
    const checked = JSON.parse(result.stdout);
    assert.deepEqual(checked.changed, ["main.ts"]); assert.deepEqual(checked.missing, ["gone.ts"]); assert.deepEqual(checked.added, ["new.ts"]);
    assert.equal(checked.modelCalls, 0); assert.equal(checked.artifactWrites, 0);
    assert.equal(await readFile(path.join(artifact, "blueprint.json"), "utf8"), bytes);
    assert.equal(await readFile(path.join(artifact, "blueprint.md"), "utf8"), "User notes\n");
    await assert.rejects(exec("bash", [path.join(root, "afx-cli"), "blueprint", "rebuild", "--blueprint", artifact, "--code-root", code]), /capable host/);
    assert.deepEqual((await readdir(code)).sort(), [".env", "main.ts", "new.ts"]);
    assert.deepEqual((await readdir(artifact)).sort(), ["blueprint.json", "blueprint.md"]);
  } finally { await rm(temporary, { recursive: true, force: true }); }
});

test("canonical pack and generated plugin expose truthful Blueprint capabilities", async () => {
  const skill = await readFile(path.join(root, "skills/agenticflowx/afx-blueprint/SKILL.md"), "utf8");
  const plugin = await readFile(path.join(root, "plugins/afx/skills/blueprint/SKILL.md"), "utf8");
  assert.match(skill, /CLI check does not implement model-assisted Update\/Rebuild/);
  assert.match(plugin, /\/afx:blueprint check/);
  assert.match(await readFile(path.join(root, "packs/afx-pack-agenticflowx.yaml"), "utf8"), /- afx-blueprint/);
});
