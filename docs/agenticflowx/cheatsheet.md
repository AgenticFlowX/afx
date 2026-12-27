---
afx: true
type: GUIDE
tags: [afx, reference, cheatsheet]
---

# AFX Command Cheatsheet

> One-page reference for the AgenticFlowX workflow.

For a live walkthrough, add the optional QA pack. Try `/afx-agent-led-demo init` then `/afx-agent-led-demo run <feature>`. Preview from `/afx-sprint demo <feature>`, `/afx-spec demo <feature>` or `/afx-dash demo <feature>`. See the [example](../../examples/agent-led-acceptance/README.md#watch-a-live-demo) for Claude and Codex invocation.

Use the [planning handoff](../../skills/agenticflowx/afx-help/references/product-quality.md) to decide when a walkthrough is useful. For a UI test, the [product quality prompt and report](../../skills/qa/afx-ui-acceptance/assets/product-quality.md) cover the visible result, usability and missing evidence.

For user-level skills, follow the [one-time setup](../../examples/engineering-profiles/setup.md). Then use `$afx-setup check` in Codex or `/afx-setup check` in Claude Code to preview updates.

With the optional Dev pack, ask `afx-git-workflow` to prepare a focused commit. It follows the repository's hook and changelog rules, defaults to a Conventional Commits title and leaves partial tasks open.

For worktrees, put the trusted VS Code tracker path in private instructions. `afx-git-workflow` can register a folder, check it without writes and retire only its own entry.

## The Golden Rule

| Command     | When to use         |
| :---------- | :------------------ |
| `/afx-next` | **Whenever stuck.** |

---

## AFX Core — daily use

These six commands cover 90% of the workflow:

| Command         | Purpose                                               |
| :-------------- | :---------------------------------------------------- |
| `/afx-spec`     | Spec lifecycle (create, review, approve)              |
| `/afx-design`   | Design authoring and approval                         |
| `/afx-task`     | Implementation lifecycle (plan, pick, code, complete) |
| `/afx-research` | Research workflow (explore, compare, finalize)        |
| `/afx-session`  | Session capture (note, log, recap, capture)           |
| `/afx-context`  | Agent handoff (save, load)                            |

## AFX Support — situational

| Command         | Purpose                            |
| :-------------- | :--------------------------------- |
| `/afx-next`     | Context-aware next action          |
| `/afx-sprint`   | Single-doc SDD (fast prototyping)  |
| `/afx-scaffold` | Scaffold spec folders and ADRs     |
| `/afx-adr`      | ADR management                     |
| `/afx-check`    | Quality gates (path, trace, links) |
| `/afx-report`   | Traceability metrics               |
| `/afx-discover` | Project intelligence               |
| `/afx-dev`      | Debug, refactor, review, test      |
| `/afx-release`  | Preview a release and verify the repository publisher's results |
| `/afx-hello`    | Installation verification          |
| `/afx-help`     | Command reference                  |

---

## Phase 1: Plan & Init

| Goal                    | Command                           | Notes                                 |
| :---------------------- | :-------------------------------- | :------------------------------------ |
| **New Feature**         | `/afx-scaffold spec <name>`       | Creates full scaffold (`docs/specs`)  |
| **New ADR**             | `/afx-adr create <title>`         | Creates global ADR in `docs/adr/`     |
| **Discover Project**    | `/afx-discover capabilities`      | Understand existing setup             |
| **Find Infrastructure** | `/afx-discover infra [type]`      | Locate provisioning scripts           |
| **Find Scripts**        | `/afx-discover scripts [keyword]` | Find automation/deployment scripts    |
| **Diagnostics**         | `/afx-hello`                      | Verify AFX installation & environment |

---

## Phase 2: Design

| Goal         | Command                | Notes                               |
| :----------- | :--------------------- | :---------------------------------- |
| **Author**   | `/afx-design author`   | Draft design doc from approved spec |
| **Validate** | `/afx-design validate` | Check design completeness           |
| **Review**   | `/afx-design review`   | Review design against spec          |
| **Approve**  | `/afx-design approve`  | Mark design as approved             |

---

## Phase 3: Task Planning & Execution (The Loop)

**Cycle**: Plan Tasks (`task plan`) -> Pick Task (`task pick`) -> Code (`task code`) -> Verify (`task verify`)

| Goal              | Command                       | Notes                                  |
| :---------------- | :---------------------------- | :------------------------------------- |
| **Plan Tasks**    | `/afx-task plan`              | Generate tasks from approved design    |
| **Pick Task**     | `/afx-task pick <spec>`       | Assigns next unchecked task            |
| **Implement**     | `/afx-task code`              | Write code. **Must** add `@see` links. |
| **Verify Task**   | `/afx-task verify <task-id>`  | Static check: Does file match spec?    |
| **Complete Task** | `/afx-task complete <task>`   | Mark task as complete                  |
| **Sync**          | `/afx-task sync`              | Bidirectional GitHub sync              |
| **Brief**         | `/afx-task brief <task-id>`   | Get implementation summary             |
| **Review**        | `/afx-task review`            | Review task implementation             |
| **Capture Idea**  | `/afx-session note "content"` | Save thought without stopping.         |
| **Save Context**  | `/afx-session log`            | Summarize discussion to `journal.md`.  |

---

## Phase 4: Develop (Supporting)

| Goal         | Command                  | Notes                              |
| :----------- | :----------------------- | :--------------------------------- |
| **Debug**    | `/afx-dev debug <error>` | Trace error against spec.          |
| **Refactor** | `/afx-dev refactor`      | Clean code, preserve `@see` links. |
| **Review**   | `/afx-dev review`        | Code review against specs.         |
| **Test**     | `/afx-dev test`          | Run/generate tests.                |
| **Optimize** | `/afx-dev optimize`      | Performance optimization.          |

---

## Phase 5: Verify (Quality Gates)

Use [`afx-agent-led-acceptance`](../../examples/agent-led-acceptance/README.md) for a full run. Try “Verify Save and Cancel, check persistence after reopening and report any gaps.” Ask for status only to review previous evidence without starting the app.

With the QA pack installed, use `afx-ui-acceptance` for interactive verification. Try “Check the discard flow in Storybook and the app. Report each target separately.”

**Gate 1 (Blocking)**: `/afx-check path` must pass before marking complete.

| Goal              | Command                      | Notes                                   |
| :---------------- | :--------------------------- | :-------------------------------------- |
| **Check Runtime** | `/afx-check path <path>`     | **Mandatory**. Traces execution flow.   |
| **Audit Task**    | `/afx-task verify <task-id>` | Static check: Does file match spec?     |
| **Lint Specs**    | `/afx-check trace`           | Find orphaned code (missing `@see`).    |
| **Verify Links**  | `/afx-check links <spec>`    | Ensure specs don't have broken anchors. |
| **Check Deps**    | `/afx-check deps`            | Verify dependency constraints.          |
| **Coverage**      | `/afx-check coverage`        | Spec-to-code coverage analysis.         |

---

## Phase 6: Ship & Context

| Goal             | Command             | Notes                                  |
| :--------------- | :------------------ | :------------------------------------- |
| **Where am I?**  | `/afx-next`         | Context-aware next action guidance.    |
| **Context**      | `/afx-context save` | Bundle context for next agent/session. |
| **Load Context** | `/afx-context load` | Load context from previous agent.      |

---

## Reference: Annotations

All code MUST link back to specs (PRDs).

```typescript
// TODO: Implement search filter
// @see docs/specs/user-auth/tasks.md [FR-1]

export function search() { ... }
// @see docs/specs/user-auth/design.md [DES-API]
```

## File Layout

```text
docs/adr/                  # Global ADRs (cross-cutting decisions)
├── ADR-0001-slug.md
└── ...

docs/specs/{feature}/      # Feature specs
├── spec.md       # Requirements (What)
├── design.md     # Architecture (How)
├── tasks.md      # Checklist (Progress)
├── journal.md    # Discussion Log (History)
└── research/     # Feature-local decisions (ADRs)
```
