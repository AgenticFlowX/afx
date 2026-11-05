import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";
const exec = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "afx-cli");
test("context validates v2 offline and never enters installation, including malformed or unsupported input", async () => {
  const temporary = await mkdtemp(path.join(tmpdir(), "afx-cli-context-"));
  try {
    const artifact = path.join(temporary, "private");
    const code = path.join(temporary, "code");
    await mkdir(artifact);
    await mkdir(code);
    await writeFile(
      path.join(code, "main.ts"),
      "export const untouched = true;\n",
    );
    const manifest = JSON.parse(
      await readFile(
        path.join(
          root,
          "assets/contracts/blueprint/examples/blueprint-v2.json",
        ),
        "utf8",
      ),
    );
    const modelRaw = await readFile(
      path.join(root, "assets/contracts/blueprint/examples/model-v2.json"),
      "utf8",
    );
    const model = JSON.parse(modelRaw);
    await mkdir(path.join(artifact, path.dirname(manifest.artifacts.traces)), {
      recursive: true,
    });
    await mkdir(path.join(artifact, "model/revisions"), { recursive: true });
    await writeFile(
      path.join(artifact, "blueprint.json"),
      JSON.stringify(manifest),
    );
    await writeFile(
      path.join(artifact, manifest.artifacts.traces),
      JSON.stringify({
        kind: "afx-blueprint-traces",
        schemaVersion: 2,
        blueprintId: manifest.id,
        revision: 1,
        updatedAt: manifest.updatedAt,
        positionEncoding: "utf-16",
        links: [],
      }),
    );
    const modelPath = `model/revisions/${model.modelRevisionId}.json`;
    await writeFile(path.join(artifact, modelPath), modelRaw);
    await writeFile(
      path.join(artifact, "model/index.json"),
      JSON.stringify({
        kind: "afx-blueprint-model-index",
        schemaVersion: 2,
        blueprintId: manifest.id,
        revision: 1,
        updatedAt: manifest.updatedAt,
        entries: [
          {
            repositoryId: model.repositoryId,
            baselineId: model.baseline.id,
            modelRevisionId: model.modelRevisionId,
            path: modelPath,
            contentHash: `sha256:${createHash("sha256").update(modelRaw).digest("hex")}`,
          },
        ],
      }),
    );
    const result = await exec(
      cli,
      ["context", "--blueprint", artifact, "--code-root", code, "--json"],
      { cwd: code },
    );
    const context = JSON.parse(result.stdout);
    assert.equal(context.codeRoot, await realpath(code));
    assert.equal(context.artifactRoot, await realpath(artifact));
    assert.equal(context.modelRevisionId, model.modelRevisionId);
    assert.equal(context.capabilities.contextReadOnly, true);
    assert.deepEqual(await readdir(code), ["main.ts"]);
    await writeFile(
      path.join(artifact, "blueprint.json"),
      JSON.stringify({ ...manifest, schemaVersion: 99 }),
    );
    await assert.rejects(
      exec(cli, ["context", "--blueprint", artifact, "--code-root", code]),
      (error) => error.code === 2 && error.stderr.includes("Unsupported"),
    );
    await assert.rejects(
      exec(cli, ["context", "--unexpected", code]),
      (error) => error.code === 2,
    );
    assert.deepEqual(await readdir(code), ["main.ts"]);
    assert.equal(
      await readFile(path.join(code, "main.ts"), "utf8"),
      "export const untouched = true;\n",
    );
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
test("compact v3 context keeps Blueprint, code and document roots separate", async () => {
  const temporary = await mkdtemp(path.join(tmpdir(), "afx-cli-context-v3-"));
  try {
    const blueprint = path.join(temporary, "blueprint");
    const code = path.join(temporary, "code");
    const documents = path.join(temporary, "documents");
    await mkdir(blueprint);
    await mkdir(code);
    await mkdir(path.join(documents, "docs/specs/demo"), { recursive: true });
    const manifest = JSON.parse(
      await readFile(
        path.join(
          root,
          "assets/contracts/blueprint/examples/blueprint-v3.json",
        ),
        "utf8",
      ),
    );
    await writeFile(
      path.join(blueprint, "blueprint.json"),
      JSON.stringify(manifest),
    );
    await writeFile(
      path.join(blueprint, "blueprint.md"),
      "# Example repository\n",
    );
    await writeFile(
      path.join(documents, "docs/specs/demo/demo.md"),
      "---\ntype: SPRINT\n---\n\n# Demo\n\n#### 1.1 Ship the path\n",
    );
    const result = await exec(cli, [
      "context",
      "--blueprint",
      blueprint,
      "--code-root",
      code,
      "--document-root",
      `sdd=${documents}`,
      "--sprint",
      "demo",
      "--task",
      "1.1",
      "--json",
    ]);
    const context = JSON.parse(result.stdout);
    assert.equal(context.blueprintRoot, await realpath(blueprint));
    assert.equal(context.codeRoot, await realpath(code));
    assert.equal(context.documentRoots.sdd, await realpath(documents));
    assert.equal("artifactRoot" in context, false);
    assert.equal(context.freshness, "uninspected");
    assert.deepEqual((await readdir(blueprint)).sort(), [
      "blueprint.json",
      "blueprint.md",
    ]);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
test("a copied CLI without packaged helper fails before installer dispatch", async () => {
  const temporary = await mkdtemp(path.join(tmpdir(), "afx-cli-no-assets-"));
  try {
    const copied = path.join(temporary, "afx-cli");
    await writeFile(copied, await readFile(cli), { mode: 0o700 });
    await assert.rejects(
      exec(copied, ["context", "--help"], { cwd: temporary }),
      (error) =>
        error.code === 2 && error.stderr.includes("full AFX checkout/archive"),
    );
    assert.deepEqual(await readdir(temporary), ["afx-cli"]);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
