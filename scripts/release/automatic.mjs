import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { advance, api, context, gh, output, qualify, scope, stage } from "./driver.mjs";
import { git, preview, stable } from "./plan.mjs";

const repo = "AgenticFlowX/afx";
const catalog = "skills.json";
const changes = "CHANGELOG.md";
export function notes(text, { previous, next, changes: entries }, date) {
  const marker = "## [Unreleased]";
  assert(stable.test(next) && !text.includes("## [" + next.slice(1) + "]"));
  // Earlier changelogs also contain a historical Unreleased roadmap.
  const first = text.search(/^## \[/m);
  assert(first >= 0 && text.startsWith(marker + "\n", first));
  const intro = text.slice(0, first);
  const tail = text.slice(first + marker.length);
  const start = tail.search(/^## \[/m);
  assert(start >= 0 && tail.startsWith("## [" + previous.slice(1) + "]", start));
  const curated = tail.slice(0, start).trim();
  const bullets = entries.map((entry) => "- " + entry.title).join("\n");
  assert(curated || bullets);
  return (
    intro +
    marker +
    "\n\n## [" +
    next.slice(1) +
    "] - " +
    date +
    "\n\n" +
    (curated || bullets) +
    "\n\n" +
    tail.slice(start)
  );
}
export function prepare(plan, date) {
  const before = readFileSync(catalog, "utf8");
  assert.equal("v" + JSON.parse(before).version, plan.previous);
  const after = before.replace(
    '"version": "' + plan.previous.slice(1) + '"',
    '"version": "' + plan.next.slice(1) + '"',
  );
  assert.equal("v" + JSON.parse(after).version, plan.next);
  writeFileSync(catalog, after);
  writeFileSync(changes, notes(readFileSync(changes, "utf8"), plan, date));
  execFileSync(process.execPath, ["scripts/build-plugins.mjs"], { stdio: "inherit" });
}
export const pluginMetadata = (path) =>
  path === ".claude-plugin/marketplace.json" ||
  /^plugins\/[\w-]+\/\.claude-plugin\/plugin\.json$/.test(path);
async function run(mode) {
  context(repo);
  if (mode === "qualify")
    return qualify(repo, { marketplace: ["verify", "RoomLedger browser QA"] });
  if (mode === "publish" || mode === "resume") {
    const tag = "v" + JSON.parse(readFileSync(catalog)).version;
    assert(stable.test(tag));
    const sha = git("rev-parse", "HEAD");
    if (mode === "publish") advance(repo, tag);
    else {
      assert.equal(context(repo), sha);
      assert.equal(api(repo, "commits/main").sha, sha);
      assert.equal(git("show", "-s", "--format=%s", sha), "chore(release): " + tag);
      assert.equal(git("cat-file", "-t", tag), "tag");
      assert.equal(git("rev-parse", tag + "^{commit}"), sha);
      assert.equal(
        git("show", "-s", "--format=%ae", sha),
        "41898282+github-actions[bot]@users.noreply.github.com",
      );
      assert.equal(preview(sha + "^").next, tag);
    }
    const body = readFileSync(changes, "utf8")
      .split("## [" + tag.slice(1) + "]")[1]
      .split("\n## [")[0]
      .split("\n")
      .slice(1)
      .join("\n")
      .trim();
    assert(body);
    if (api(repo, "releases?per_page=100").some((r) => r.tag_name === tag))
      throw Error("Existing release. Inspect its state before recovery.");
    console.log(
      gh(
        "release",
        "create",
        tag,
        "--verify-tag",
        "--target",
        sha,
        "--title",
        tag,
        "--notes",
        body,
      ),
    );
    return;
  }
  assert(["plan", "stage"].includes(mode));
  const plan = preview();
  console.log(JSON.stringify(plan));
  if (!plan.next) return;
  scope(repo, plan.previous);
  if (mode === "plan") return output("tag", plan.next);
  assert.equal(plan.next, process.env.TAG);
  prepare(plan, new Date().toISOString().slice(0, 10));
  stage(repo, plan.next, [catalog, changes, ".claude-plugin/marketplace.json"], pluginMetadata);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await run(process.argv[2]);
