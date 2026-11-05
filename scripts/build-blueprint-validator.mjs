#!/usr/bin/env node
// Build-only dependency directory must provide ajv@8.20.0, ajv-formats@3.0.1 and esbuild@0.28.2.
// Usage: node scripts/build-blueprint-validator.mjs /path/to/node_modules
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../assets/contracts/blueprint",
);
if (!process.argv[2])
  throw new Error(
    "Supply a build-only node_modules directory containing the pinned validator dependencies.",
  );
const require = createRequire(
  join(resolve(process.argv[2]), "__blueprint-build.cjs"),
);
const Ajv = require("ajv/dist/2020");
const addFormats = require("ajv-formats");
const standalone = require("ajv/dist/standalone").default;
const esbuild = require("esbuild");
for (const [name, version] of [
  ["ajv", "8.20.0"],
  ["ajv-formats", "3.0.1"],
  ["esbuild", "0.28.2"],
])
  if (require(`${name}/package.json`).version !== version)
    throw new Error(`Expected ${name}@${version}.`);
const ajv = new Ajv({ strict: true, allErrors: true, code: { source: true } });
addFormats(ajv);
for (const file of [
  "blueprint.schema.json",
  "blueprint-v2.schema.json",
  "blueprint-v3.schema.json",
])
  ajv.addSchema(JSON.parse(readFileSync(join(root, file), "utf8")));
const code = standalone(ajv, {
  v1: "urn:afx:blueprint:1",
  v2: "urn:afx:blueprint:2",
  v3: "urn:afx:blueprint:3",
});
esbuild.buildSync({
  stdin: {
    contents: code,
    resolveDir: resolve(process.argv[2], ".."),
    sourcefile: "blueprint-validator.cjs",
  },
  outfile: join(root, "validate.cjs"),
  bundle: true,
  platform: "node",
  format: "cjs",
  minify: true,
  banner: {
    js: "// Generated offline validator from canonical Blueprint schemas. Rebuild with scripts/build-blueprint-validator.mjs.",
  },
});

writeFileSync(
  join(root, "validator-NOTICES.txt"),
  ["ajv", "ajv-formats"]
    .map(
      (name) =>
        `${name} — ${require(`${name}/package.json`).version}\n\n${readFileSync(join(dirname(require.resolve(`${name}/package.json`)), "LICENSE"), "utf8")}`,
    )
    .join("\n\n"),
);
