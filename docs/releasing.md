# Releasing AFX

A maintainer merge to main is the release decision when the repository variable `AFX_AUTO_RELEASE` is `enabled`. Leave the variable unset to keep automatic publication off. Pause new releases by changing it to `off`. Inspect active runs before intervening.

The planner reads the first-parent range from the last stable tag. A breaking header or footer selects a major bump, a feature selects minor and a fix or performance change selects patch. The largest change wins. Documentation, chores, CI and plain reverts alone produce no release. Use the PR title as the squash title or the first line of a standard merge body.

1. Preview with `node scripts/release/plan.mjs` in a full checkout. Add release notes to `CHANGELOG.md` under Unreleased. Regenerate plugins for source edits before merging.
2. The workflow compares main with the merged PR and the latest stable release. It updates only the catalog, changelog and generated plugin manifests on a temporary branch. It dispatches marketplace verification and RoomLedger on the generated revision.
3. After both jobs pass, one atomic push advances main and creates the annotated version tag. Only then is the GitHub release published. The extension checks the published core separately. Optional packs can ship without a VS Code release.

Use **Release AFX → preview** for a read-only plan or **rehearse** to exercise verification on current main without creating a version or tag. The workflow uses the repository token and explicitly dispatches CI because bot pushes do not trigger the usual push workflows.

If main moves before publication, inspect the next plan. If a tag was created but the GitHub release is missing, check the matching successful qualification and choose **resume** while the generated commit is still main. Never move or replace a published tag. Inspect an existing draft or conflicting history manually. For a published defect, merge a forward fix.
