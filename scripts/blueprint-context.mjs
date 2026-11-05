#!/usr/bin/env node
// Read-only Blueprint context for CLI and compatible coding agents. Never invokes installation.
import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const validators = require("../assets/contracts/blueprint/validate.cjs");
function validate(value) {
  const validator =
    value?.schemaVersion === 1
      ? validators.v1
      : value?.schemaVersion === 2
        ? validators.v2
        : value?.schemaVersion === 3
          ? validators.v3
          : undefined;
  if (!validator)
    throw new Error(
      "Unsupported Blueprint version; migrate explicitly with a supported consumer.",
    );
  if (!validator(value))
    throw new Error(
      `Invalid Blueprint contract: ${JSON.stringify(validator.errors?.slice(0, 3))}`,
    );
  return value;
}
function portable(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    !/[\\:\u0000-\u001f]/.test(value) &&
    !path.posix.isAbsolute(value) &&
    !value
      .split("/")
      .some((part) => part === "." || part === ".." || part === ".git")
  );
}
async function contained(root, relative) {
  if (!portable(relative))
    throw new Error(`Invalid portable artifact path: ${relative}`);
  const file = await realpath(path.join(root, relative));
  const relation = path.relative(root, file);
  if (
    relation === ".." ||
    relation.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relation)
  )
    throw new Error("Artifact escapes the Blueprint root.");
  return file;
}
async function json(file) {
  return JSON.parse(await readFile(file, "utf8"));
}
async function main(args) {
  if (args.includes("--help") || args.includes("-h")) {
    process.stdout.write(
      "Usage: afx-cli context --blueprint <folder|blueprint.json> --code-root <checkout> [--repository <id>] [--document-root <id>=<folder>] [--sprint <id>] [--task <id>] [--json]\nRead-only; emits validated explicit context. Does not install, inspect with a model, or write files.\n",
    );
    return;
  }
  const values = new Map();
  for (let index = 0; index < args.length; index++) {
    const key = args[index];
    if (key === "--json") continue;
    if (
      ![
        "--blueprint",
        "--code-root",
        "--repository",
        "--document-root",
        "--sprint",
        "--task",
      ].includes(key) ||
      !args[index + 1] ||
      args[index + 1].startsWith("--") ||
      values.has(key)
    )
      throw new Error(`Invalid or duplicate context option: ${key}`);
    values.set(key, args[++index]);
  }
  if (!values.has("--blueprint") || !values.has("--code-root"))
    throw new Error(
      "context requires --blueprint and --code-root; no repository is inferred.",
    );
  const selected = await realpath(values.get("--blueprint"));
  const artifactRoot = (await stat(selected)).isDirectory()
    ? selected
    : path.dirname(selected);
  if (!(await stat(await realpath(values.get("--code-root")))).isDirectory())
    throw new Error("Code root must be a directory.");
  const codeRoot = await realpath(values.get("--code-root"));
  for (const marker of [
    ".afx-blueprint-transaction.json",
    ".afx-blueprint.lock",
  ]) {
    try {
      await stat(path.join(artifactRoot, marker));
      throw new Error(
        "Blueprint is being written or requires recovery; retry after the writer finishes.",
      );
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  const manifest = validate(
    await json(await contained(artifactRoot, "blueprint.json")),
  );
  if (manifest.kind !== "afx-blueprint")
    throw new Error("Expected a Blueprint manifest.");
  const repository = values.has("--repository")
    ? manifest.repositories.find(
        (item) => item.id === values.get("--repository"),
      )
    : manifest.repositories.length === 1
      ? manifest.repositories[0]
      : undefined;
  if (!repository)
    throw new Error(
      "Select one declared repository explicitly with --repository.",
    );
  if (manifest.schemaVersion < 3) {
    const traces = validate(
      await json(await contained(artifactRoot, manifest.artifacts.traces)),
    );
    if (
      traces.kind !== "afx-blueprint-traces" ||
      traces.blueprintId !== manifest.id ||
      traces.schemaVersion !== manifest.schemaVersion ||
      traces.links.some(
        (link) =>
          !manifest.repositories.some(
            (repo) => repo.id === link.source.repositoryId,
          ),
      )
    )
      throw new Error("Trace store identity does not match the Blueprint.");
  }
  let model;
  if (manifest.schemaVersion === 2) {
    const index = validate(
      await json(await contained(artifactRoot, manifest.artifacts.modelIndex)),
    );
    if (
      index.kind !== "afx-blueprint-model-index" ||
      index.blueprintId !== manifest.id
    )
      throw new Error("Model index belongs to another Blueprint.");
    const entry = [...index.entries]
      .reverse()
      .find((item) => item.repositoryId === repository.id);
    if (entry) {
      const raw = await readFile(
        await contained(artifactRoot, entry.path),
        "utf8",
      );
      if (
        `sha256:${createHash("sha256").update(raw).digest("hex")}` !==
        entry.contentHash
      )
        throw new Error("Immutable model hash mismatch.");
      model = validate(JSON.parse(raw));
      if (
        model.kind !== "afx-blueprint-model" ||
        model.blueprintId !== manifest.id ||
        model.repositoryId !== repository.id ||
        model.modelRevisionId !== entry.modelRevisionId
      )
        throw new Error("Model identity mismatch.");
    }
  } else if (manifest.schemaVersion === 3) model = manifest.model;
  const documentRoots = {};
  if (values.has("--document-root")) {
    const separator = values.get("--document-root").indexOf("=");
    if (separator < 1)
      throw new Error("--document-root must use <id>=<folder>.");
    const id = values.get("--document-root").slice(0, separator);
    if (!manifest.documents?.some((item) => item.id === id))
      throw new Error("Document root is not declared by this Blueprint.");
    const root = await realpath(
      values.get("--document-root").slice(separator + 1),
    );
    if (!(await stat(root)).isDirectory())
      throw new Error("Document root must be a directory.");
    documentRoots[id] = root;
  }
  const sprintId = values.get("--sprint");
  if (sprintId) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(sprintId))
      throw new Error("Invalid Sprint id.");
    const sprintRoot =
      manifest.schemaVersion === 3
        ? Object.values(documentRoots)[0]
        : artifactRoot;
    if (!sprintRoot)
      throw new Error(
        "--sprint requires a bound --document-root for Blueprint v3.",
      );
    const sprintRelative =
      manifest.schemaVersion === 3
        ? `docs/specs/${sprintId}/${sprintId}.md`
        : `${manifest.artifacts.sprints}/${sprintId}/${sprintId}.md`;
    const sprint = await readFile(
      await contained(sprintRoot, sprintRelative),
      "utf8",
    );
    if (!/^type:\s*SPRINT\s*$/m.test(sprint))
      throw new Error("Selected artifact is not an AFX Sprint.");
    const task = values.get("--task");
    if (
      task &&
      !sprint.split("\n").some((line) => line.startsWith(`#### ${task} `))
    )
      throw new Error("Task is not present in the selected Sprint.");
  } else if (values.has("--task")) throw new Error("--task requires --sprint.");
  const context = {
    blueprintId: manifest.id,
    repositoryId: repository.id,
    checkoutId: `${repository.id}:${codeRoot}`,
    codeRoot,
    blueprintRoot: artifactRoot,
    ...(manifest.schemaVersion < 3 ? { artifactRoot } : { documentRoots }),
    blueprintRevision: manifest.revision,
    tracePolicy: {
      mode: "external",
      version: manifest.traceability.policyVersion,
    },
    ...(sprintId ? { sprintId } : {}),
    ...(values.has("--task") ? { taskId: values.get("--task") } : {}),
    modelRevisionId: model?.modelRevisionId ?? null,
    freshness: model ? "requires-source-revalidation" : "uninspected",
    capabilities: {
      sourceWrites: "agent-dependent",
      artifactWrites: "agent-dependent",
      inspection: "not-run",
      contextReadOnly: true,
    },
  };
  process.stdout.write(`${JSON.stringify(context, null, 2)}\n`);
}
main(process.argv.slice(2)).catch((error) => {
  process.stderr.write(`AFX context: ${error.message}\n`);
  process.exitCode = 2;
});
