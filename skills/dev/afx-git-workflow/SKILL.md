---
name: afx-git-workflow
description: Prepare Conventional Commits, respect repository hooks, reconcile verified tasks, manage worktrees and an optional VS Code tracker, and recover Git history. Use for commit preparation, branch operations and Git status.
license: MIT
metadata:
  afx-owner: "@rix"
  afx-tags: "git,workflow,rebase,cherry-pick,bisect"
---

# AFX Git Workflow

Start with the repository that owns the change. A status or review request is read-only. Report the current branch, changes, evidence and blockers without staging, committing, running hooks or starting new checks.

> Adapted from [antigravity-awesome-skills](https://github.com/anthropics/awesome-claude-code-skills) (MIT). Original: `git-advanced-workflows` by community contributors.

## Before a commit

1. Confirm permission for the requested Git operation. Check the working directory, branch, upstream and linked worktrees. Inspect the staged, unstaged and untracked changes separately. A commit does not authorise a push, release or issue closure.
2. Read the applicable project instructions, contribution guide, commit template, commitlint, changelog rules and branch policy. Inspect `git config --show-origin --get core.hooksPath` and `git rev-parse --git-path hooks`. Follow required scopes, trailers, signing and review rules. Consult recent accepted commits when documentation is silent.
3. Match each in-scope change to the exact task and required checks. Reuse evidence only for the same inputs and revision. Hand implementation or missing checks to the project workflow. Keep private task references out of public history.
4. Reconcile only verified task criteria in the owning artifact. Preserve Human cells and partial work. Include required task and changelog changes when they belong in this repository. A pending CI or review gate stays pending.

## Commit and verify

- Default to a **title only** in Conventional Commits format, for example `fix(qa): detect lost edits after save`. Use the project's allowed types and scopes. Include a body, breaking change declaration, sign-off or attribution only if required or requested. Omit generated summaries and unsolicited co-author trailers.
- Stage explicit paths or reviewed hunks. Review the exact proposed diff and check whitespace. Preserve unrelated staged work. For entirely in-scope files, `git commit --only -m "..." -- file` commits the working copy of that path. Never use it for a path with mixed edits. Stop if the change cannot be isolated safely.
- Let Git run its configured hooks normally. Never bypass hooks or change configuration to force success. After failure or automatic edits, inspect both diffs, record the failure, correct only the cause and repeat affected checks. Do not report a failed commit as delivered.
- Confirm the resulting revision, message, changed paths and remaining index. Close only tasks with all required gates passed. Record Agent evidence once using the project workflow. Preserve human approval and leave external issues to the authorised issue or merge process.
- Before an authorised push, inspect **all** outgoing commits and the current remote head. Stop on unrelated history, changes since review or protection conflicts. Verify the pushed revision and CI before claiming delivery.

## History operations

Use the following examples only for the requested operation on an identified branch. Preserve existing changes. Rewriting history, dropping commits and force-pushing require explicit permission. Never run a reset, clean or stash as routine preparation.

## Interactive Rebase

Clean up before merging — squash noise, reword unclear messages.

```bash
git rebase -i HEAD~5              # last 5 commits
git rebase -i $(git merge-base HEAD main)  # all branch commits
```

Operations: `pick` (keep), `reword` (rename), `squash` (combine), `fixup` (combine silently), `drop` (remove)

## Cherry-Pick

Apply specific commits without merging a whole branch.

```bash
git cherry-pick abc123            # single commit
git cherry-pick abc123..def456    # range
git cherry-pick -n abc123         # stage only, don't commit
```

## Bisect

Find the exact commit that introduced a bug — binary search.

```bash
git bisect start
git bisect bad                    # current is broken
git bisect good v1.5.0            # this version worked
# git tests each midpoint — mark good/bad until found
git bisect reset                  # done, back to normal
```

## Worktrees

Work on multiple branches simultaneously without stashing.

```bash
git worktree add ../hotfix hotfix-branch
# work in ../hotfix without affecting main worktree
git worktree remove ../hotfix
```

### Optional VS Code tracker

Only use an existing, trusted `.code-workspace` path explicitly configured by the user or private instructions. Without one, skip tracking. Never copy a personal path into the repository. Use Node.js 18+ and resolve `scripts/tracker.mjs` from this installed skill directory.

1. Check `git worktree list --porcelain` in the owning repo. On creation or resumption, confirm the worktree root and tracker are on the same accessible host. Run `node scripts/tracker.mjs add "TRACKER.code-workspace" "WORKTREE"` once. This does not open or refocus VS Code.
2. For status, use `status` in place of `add`. It makes no writes. Keep the folder listed throughout review and handoff.
3. Only after confirmed retirement and verification against the owning repository's worktree list, run `retire` with the same paths. A missing mount or an inaccessible WSL path cannot establish retirement. The helper preserves manual and edited entries. Never remove one yourself to force cleanup.
4. On missing Node, invalid JSONC, ambiguous paths, denied access, concurrent edits or a stale lock, preserve the Git work and report the gap. The lock coordinates cooperating writers. External editors may still race the final replacement. Re-read before retrying. Never delete someone else's lock.

Use host-native paths. Test Windows and WSL separately before enabling cross-host tracking. Do not translate drive letters or assume two mounts refer to the same folder.

## Recovery (Reflog)

Git almost never deletes anything. The reflog is your safety net.

```bash
git reflog                        # see everything that happened
git checkout HEAD@{3}             # go back 3 operations
git branch recovery HEAD@{5}     # rescue "lost" commits
```

## Report

Lead with the result and revision if one exists. List verified tasks, remaining work, failed hooks or pending CI and the next owner. Keep the response short.
