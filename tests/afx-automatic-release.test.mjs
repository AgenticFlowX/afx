import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { notes, pluginMetadata } from "../scripts/release/automatic.mjs";
import { checked, validatePaths } from "../scripts/release/driver.mjs";
import { plan } from "../scripts/release/plan.mjs";

test("qualify only the expected repository, workflow, event, branch and commit", () => {
  const run = {
    head_repository: { full_name: "org/project" },
    path: ".github/workflows/check.yml",
    event: "workflow_dispatch",
    head_sha: "tested",
    head_branch: "temporary",
    conclusion: "success",
  };
  const verify = (diff) =>
    checked({ ...run, ...diff }, "org/project", "check", "tested", "temporary");
  verify({});
  for (const diff of [
    { head_repository: { full_name: "fork/project" } },
    { head_sha: "stale" },
    { head_branch: "main" },
    { path: "other" },
    { event: "pull_request" },
    { conclusion: null },
    { conclusion: "skipped" },
    { conclusion: "failure" },
  ])
    assert.throws(() => verify(diff));
});
test("normal and squash merges select the same version", () => {
  const preview = (...titles) => plan("v2.9.0", "2.9.0", titles).next;
  assert.equal(
    preview("Merge pull request #3 from owner/topic\n\nfeat(core): add a skill"),
    "v2.10.0",
  );
  assert.equal(preview("fix(core): fix a skill (#4)"), "v2.9.1");
  assert.equal(preview("feat!: new interface", "fix: repair"), "v3.0.0");
  assert.equal(preview("docs: changes", "ci: automate", "chore(release): v2.9.0"), null);
});
test("version-only changes cannot introduce application or workflow edits", () => {
  const check = (paths) =>
    validatePaths(paths, ["version", "notes"], (path) => path === "generated");
  check(["version", "notes", "generated"]);
  assert.throws(() => check(["version"]));
  assert.throws(() => check(["version", "notes", ".github/workflows/release.yml"]));
});

test("rotate curated notes, preserve history and reject duplicates", () => {
  const old = "## [Unreleased]\n\n### Added\n\n- Curated.\n\n## [2.9.1]\n\n- Earlier.\n";
  const result = plan("v2.9.1", "2.9.1", ["feat(core): example"]);
  const text = notes(old, result, "2026-12-27");
  assert.equal(text, old.replace("## [Unreleased]", "## [Unreleased]\n\n## [2.10.0] - 2026-12-27"));
  assert.throws(() => notes(text, result, "2026-12-27"));
  assert.throws(() => notes("", result, "2026-12-27"));
  assert.throws(() => notes("## [Unreleased]\n" + old, result, "2026-12-27"));
  assert(pluginMetadata("plugins/afx/.claude-plugin/plugin.json"));
  assert(!pluginMetadata("plugins/afx/skills/help/SKILL.md"));
});

test("rotate only the leading release section of the full project history", () => {
  const text = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
  const { version } = JSON.parse(readFileSync(new URL("../skills.json", import.meta.url)));
  const result = plan("v" + version, version, ["fix(core): example"]);
  const updated = notes(text, result, "2026-12-27");
  const history = text.slice(text.indexOf("## [" + version + "]"));
  assert(updated.endsWith(history));
  assert(updated.includes("## [" + result.next.slice(1) + "]"));
});
