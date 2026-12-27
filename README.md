<p align="center">
  <img src="assets/agenticflow_logo_light.svg" alt="AgenticFlowX Logo" width="600"/>
  <br/><br/>
  <a href="https://marketplace.visualstudio.com/items?itemName=AgenticFlowX.agenticflowx"><img src="https://img.shields.io/badge/Get_the-AgenticFlowX_VS_Code_Extension-ea9d34?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="AgenticFlowX VS Code Extension"/></a>
  <br/>
  <sub><a href="https://agenticflowx.github.io/">Website</a> · <a href="https://marketplace.visualstudio.com/items?itemName=AgenticFlowX.agenticflowx">Marketplace</a> · <a href="https://github.com/AgenticFlowX/agenticflowx">GitHub</a></sub>
  <br/><br/>
  <strong>Headless mode works with</strong>
  <br/><br/>
  <a href="https://docs.anthropic.com/en/docs/claude-code"><img src="https://img.shields.io/badge/Claude_Code-D97757?style=flat&logo=anthropic&logoColor=white" alt="Claude Code"/></a>
  <a href="https://platform.openai.com/docs/guides/codex"><img src="https://img.shields.io/badge/Codex-412991?style=flat&logo=openai&logoColor=white" alt="Codex"/></a>
  <a href="https://docs.github.com/en/copilot"><img src="https://img.shields.io/badge/GitHub_Copilot-000000?style=flat&logo=github-copilot&logoColor=white" alt="GitHub Copilot"/></a>
</p>

---

# AFX (AgenticFlowX) — CLI + Skills

> **Pause. Think. Plan. Ship.**

AFX is the spec-driven workflow that runs inside the **[AgenticFlowX VS Code extension](https://agenticflowx.github.io)**. This repo is the CLI and skill packs that power it — and lets you run the same workflow **headless** in Claude Code, Codex, or GitHub Copilot.

For the long-form treatment — what AFX is, why it exists, and the problems it solves — read the in-repo manual at **[docs/agenticflowx/agenticflowx.md](docs/agenticflowx/agenticflowx.md)**. For the short pitch and product surfaces, see **[agenticflowx.github.io](https://agenticflowx.github.io)**. The rest of this README is the developer reference: install path, document templates, traceability rules, and command surface.

```mermaid
flowchart LR
    subgraph gov ["Governance"]
        direction LR
        A[spec.md] -->|approved| B[design.md]
        B -->|approved| C[tasks.md]
    end
    C --> D[Code]
    D -.->|"@see"| A
    J[journal.md] -.->|"living history"| gov

    style A fill:#fff3cd
    style B fill:#cfe2ff
    style C fill:#d1e7dd
    style D fill:#f8d7da
    style J fill:#f0f0f0
```

## Why AFX

**Session continuous.** Close your laptop without losing context. Any agent — human or AI — resumes exactly where the last one left off.

- `journal.md` — append-only record of every decision and discussion
- `/afx-context save/load` — bundles spec state, task progress, and open questions for instant handoff

**Bidirectionally traceable.** Every line of code links back to the requirement that justified it.

- Every function carries a `@see` link to the spec and design section it implements
- No orphaned code. No ghost requirements. The spec stays the single source of truth

**Living specs as governance.** `spec.md` and `design.md` are not write-once artifacts — they are always current.

- Always represent the _current factual state_ of the system, written in the present tense
- Updated in place when scope changes; historical context lives in `journal.md`

**Dash and Sprint modes for fast work.** Match the ceremony to the job.

- `/afx-dash` — purpose + tasks for surgical changes and bug fixes
- `/afx-sprint` — spec + design + tasks in one document with per-section approval gates
- Graduate Dash to Sprint, or Sprint to the four-file workflow, when scope grows

**Prompt fidelity.** Capture the exact conversation that changed the spec, not just the outcome.

- `/afx-session capture` — stores the verbatim prompt that triggered a spec change or design pivot
- Includes agent identity, trigger classification, and affected anchors — so future agents know _why_, not just _what_

## Quick Start

AFX has two install paths: keep using **afx-cli** for Codex, GitHub Copilot, Claude Code, and compatible coding agents, or add the **Claude plugin** in Claude Code, Claude Desktop, or Cowork. Both use the same workflow and project markdown. The CLI can serve your coding agents while the Claude plugin is enabled alongside them.

> **Optional acceleration**: **Node.js 18+** enables the AFX document query helper for fast, structured, low-context reads of spec/design/task documents. Without Node.js, AFX still works — skills fall back to targeted text search and warn once, broadening the read when needed. Install Node.js 18+ for faster structured loading.

### Option A — Claude Code plugin (marketplace)

This repo is a self-hosting Claude Code plugin marketplace. Inside Claude Code:

```
/plugin marketplace add AgenticFlowX/afx
/plugin install afx@afx
```

Restart Claude Code or run `/reload-plugins`, then verify with `/afx:hello`.

The default install scope is **user**, so the plugin is available across projects. A **project** install only enables it in that project. In a terminal, check the scope with `claude plugin list`; use `claude plugin install afx@afx --scope user` for a user-wide install. If an update is missing, run `claude plugin marketplace update afx` followed by `claude plugin update afx@afx`, then reload plugins.

`afx` is the core workflow pack (18 skills). Role add-ons are installed the same way:

| Plugin                  | Skills | What you get                                             |
| :---------------------- | :----- | :------------------------------------------------------- |
| `afx@afx`               | 18     | **Core** — spec, design, task, sprint, session, and more |
| `afx-dev@afx`           | 5      | Clean code, TDD, git workflows, debugging, patterns      |
| `afx-qa@afx`            | 5      | [Live demos](examples/agent-led-acceptance/agent-led-demos/room-note.md), acceptance, UI checks and QA planning |
| `afx-security@afx`      | 2      | OWASP Top 10 review, security audit                      |
| `afx-architect@afx`     | 2      | Deep research, architecture patterns                     |
| `afx-product-owner@afx` | 1      | Product discovery, prioritization, PRDs                  |
| `afx-starter@afx`       | 1      | `afx-hello` install verification only                    |

> **Command form differs by install method.** Plugins namespace by plugin name, so the redundant prefix is dropped: `/afx-spec` becomes `/afx:spec`, `/afx-task` becomes `/afx:task`. Add-on packs follow the same rule — `/afx-tdd` becomes `/afx-dev:tdd`. The command word is identical either way; only the separator changes. Documentation throughout this repo uses the `afx-cli` form.
>
> Avoid loading the same AFX skills through both installation methods in the same agent. Using the CLI for Codex or another coding agent and the plugin for Claude in the same project is supported.

#### Try agent-led acceptance

Ask the QA pack to edit a note, click Save and reopen it. Can it catch a success message that hides a lost edit? The [RoomLedger walkthrough](examples/agent-led-acceptance/README.md) includes a disposable example and direct setup for Claude Code and Codex. Interactive checks need a host with browser controls.

Use the [engineering profile](examples/engineering-profiles/README.md) to adapt the example, compare installed instructions and prepare an independent handoff.

#### Claude Desktop or Cowork

In Claude, open **Customize → Plugins → Add plugin → Add marketplace → Add from a repository**. Enter `AgenticFlowX/afx` (or `https://github.com/AgenticFlowX/afx`) and select **Sync**. Once the seven plugins appear, open **Afx** and select **Add**. An enabled Afx switch confirms installation; the core plugin contains 18 skills.

Claude may show **“Auto-sync requires the Claude GitHub App to have access to this repository.”** This notice concerns automatic updates: the initial repository import and plugin installation can still succeed. Automatic sync needs separate GitHub App access to the repository.

#### Publishing to the Claude plugin directory

The marketplace above is hosted by AgenticFlowX; adding it does not create a listing in Anthropic's public directory. That directory has a separate submission and review process.

Submit one generated plugin folder at a time in the [developer portal](https://claude.ai/directory/manage). For the core workflow, use repository `AgenticFlowX/afx` and plugin path `plugins/afx`; role packs use their corresponding `plugins/<name>` path. The repository root is the marketplace catalog, not a single plugin. Each generated folder includes its own manifest, README, license, skills, and supporting resources.

Before submitting, run `node --test tests/afx-marketplace.test.mjs`, `claude plugin validate . --strict`, and `claude plugin validate plugins/afx --strict`. Follow Anthropic's [pre-submission checklist](https://claude.com/docs/plugins/pre-submission-checklist) and run validation in the portal too: local manifest validation does not check name availability or all directory policies. Increment `skills.json` and regenerate the plugins before publishing changed plugin content, so existing installs receive a new version.

### Option B — afx-cli installer (all agents)

Use this for multi-agent setups (Codex, Copilot, etc. via `.agents/skills/`), project-local `.claude/skills/`, templates, docs, and `CLAUDE.md`/`AGENTS.md` wiring.

> **OS Support**: Tested on macOS and Linux/WSL. Windows users: use **Git Bash** — tested and working.

```bash
# From your project directory
curl -sL https://raw.githubusercontent.com/AgenticFlowX/afx/main/afx-cli | bash -s -- .
```

Or if you have AFX cloned locally:

```bash
./path/to/afx/afx-cli /path/to/your/project
```

The installer prompts for your AI agents, then sets up:

- AFX skills (`.claude/skills/` and/or `.agents/skills/`), with templates bundled in each skill's `assets/`
- Configuration: `.afx.yaml`
- Docs: `docs/agenticflowx/`
- Agent context files: `CLAUDE.md` and/or `AGENTS.md`
- Directories: `docs/specs/` and `docs/adr/`

**New to AFX?** Follow [quickstart.md](docs/agenticflowx/quickstart.md) to scaffold your first spec and pick your first task in under 5 minutes.

## What's actually in the box?

AFX isn't just a script you run; it's made up of three parts that work together:

1. **The Workflow**: The actual rules and methodology. This is the "pause, think, plan" philosophy, the commands you use, and the verification steps that keep your project from turning into a mess.
2. **The Skills (`skills/`)**: These are the literal prompt instructions we feed to Claude, Codex, or Copilot. They follow the open [agentskills.io](https://agentskills.io) standard format, teaching your AI assistant how to follow the workflow, what commands like `/afx-next` do, and how to format their output.
3. **The Templates**: The physical markdown files (`spec.md`, `design.md`, etc.) that hold your project's rules and history.

> **Agent Compatibility**: Skills follow the open [agentskills.io](https://agentskills.io) standard. Tested and verified tools:

| Agent              | Status            | Notes                           |
| :----------------- | :---------------- | :------------------------------ |
| **Claude Code**    | ✅ Heavily tested | Primary development environment |
| **Codex**          | ✅ Tested         | Several validation runs         |
| **GitHub Copilot** | ✅ Tested         | Via `.github/prompts/`          |
| **Cline**          | ⚠️ Untested       | May work, not verified          |
| **AugmentCode**    | ⚠️ Untested       | May work, not verified          |
| **KiloCode**       | ⚠️ Untested       | May work, not verified          |
| **OpenCode**       | ⚠️ Untested       | May work, not verified          |

Let's look at those templates.

## The Four-File Structure

Every feature gets four files. **The sequence is mandatory** — you cannot start design until spec is approved, and you cannot open tasks until design is approved:

```
1. spec.md   → define WHAT to build (get human approval)
2. design.md → define HOW to build it (get human approval)
3. tasks.md  → define WHEN / atomic checklist (then implement)
4. journal.md → append-only log of decisions (every session)
```

```mermaid
mindmap
  root((Feature))
    spec_md["1. spec.md"]
      The WHAT
      Requirements
      User Stories
    design_md["2. design.md"]
      The HOW
      Architecture
      Data Models
    tasks_md["3. tasks.md"]
      The WHEN
      Atomic Checklist
      Quality Gates
    journal_md["journal.md"]
      Memory
      Session Logs
      Decisions & Context
```

- **`spec.md`**: Requirements only. No implementation details. `[FR-X]` and `[NFR-X]` IDs are stable anchors that code links back to. Always reflects the _current factual state_ — updated in place when scope changes, versioned and re-approved when it does.

  <details>
  <summary>View spec.md example</summary>

  ```markdown
  ---
  afx: true
  type: SPEC
  status: Draft
  owner: "@rix"
  version: "1.0"
  created_at: "2025-10-20T10:00:00.000Z"
  updated_at: "2025-10-20T10:00:00.000Z"
  tags: ["user-management"]
  ---

  # User Management - Product Specification

  ## Functional Requirements

  | ID   | Requirement                                       | Priority  |
  | ---- | ------------------------------------------------- | --------- |
  | FR-1 | Paginated, sortable list of all users.            | Must Have |
  | FR-2 | Filter by Role, Status, and Verification Context. | Must Have |

  ## Non-Functional Requirements

  | ID    | Requirement | Target              |
  | ----- | ----------- | ------------------- |
  | NFR-1 | Performance | Page load < 2s      |
  | NFR-2 | Security    | Auth on all actions |
  ```

  </details>

- **`design.md`**: Technical architecture. How you'll implement the spec. Every `##` heading has a `[DES-ID]` Node ID. Like `spec.md`, it is a living document — always the current factual state of the architecture, not a snapshot from the day it was written. Can include data models, API contracts, UI mockups, flows — whatever the agent needs to implement correctly.

  <details>
  <summary>View design.md example</summary>

  ````markdown
  ---
  afx: true
  type: DESIGN
  status: Draft
  owner: "@rix"
  version: "1.0"
  created_at: "2025-10-21T09:00:00.000Z"
  updated_at: "2025-10-21T09:00:00.000Z"
  tags: ["user-management"]
  spec: spec.md
  ---

  # User Management - Technical Design

  ## [DES-UI] UI Layout

  <!-- @see spec.md [FR-1] [FR-2] -->

  ```
  ┌─────────────────────────────────────────────────┐
  │  Users                              [+ Add User] │
  │─────────────────────────────────────────────────│
  │  Search: [____________]  Role: [All ▼]           │
  │─────────────────────────────────────────────────│
  │  Name          Role      Status    Actions       │
  │  John Doe      Admin     Active    [Edit][Delete]│
  │  Jane Smith    Member    Pending   [Edit][Delete]│
  │─────────────────────────────────────────────────│
  │  < 1 2 3 >                          10 / page ▼  │
  └─────────────────────────────────────────────────┘
  ```

  ## [DES-FLOW] Auth Flow

  ```
  Client → POST /api/users/create
    → validatePermissions(CASL) → 403 if denied
    → validateSchema(Zod)       → 400 if invalid
    → db.insert(users)          → 500 if fails
    → return { id, role }       → 201 Created
  ```

  ## [DES-DATA] Data Model

  | Column       | Type      | Description       |
  | ------------ | --------- | ----------------- |
  | `id`         | UUID      | Primary Key       |
  | `role`       | String    | admin \| member   |
  | `status`     | String    | active \| pending |
  | `created_at` | Timestamp | ISO 8601          |

  ## [DES-COMP] Component

  <!-- @see spec.md [FR-1] -->

  ```tsx
  export function UsersTable({ users, onEdit, onDelete }: UsersTableProps) {
    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <UserRow key={user.id} user={user} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </TableBody>
      </Table>
    );
  }
  ```
  ````

  </details>

- **`tasks.md`**: Implementation checklist. Structured using dot-notation derived from traditional **Work Breakdown Structures (WBS)**. Requires two-stage verification (Agent + Human) before a phase is closed.

  ```markdown
  ---
  afx: true
  type: TASKS
  status: Draft
  owner: "@rix"
  version: "1.0"
  created_at: "2025-10-22T08:00:00.000Z"
  updated_at: "2025-10-22T08:00:00.000Z"
  tags: ["user-management"]
  spec: spec.md
  design: design.md
  ---

  # User Management - Implementation Tasks

  ## Phase 1: Data Layer

  - [ ] 1.1 Add User model to schema and run migrations
  - [ ] 1.2 Implement repository interface and adapter

  ## Phase 2: Frontend UI

  - [ ] 2.1 Build `<UsersTable />` with Tailwind styling
  - [ ] 2.2 Wire table to server action with Zod validation

  ## Work Sessions

  | Date | Task | Action | Files Modified | Agent | Human |
  | ---- | ---- | ------ | -------------- | ----- | ----- |
  ```

- **`journal.md`**: Append-only historical log of all discussions and decisions.

  ```markdown
  ---
  afx: true
  type: JOURNAL
  owner: "@rix"
  created_at: "2025-10-20T10:00:00.000Z"
  updated_at: "2025-10-24T14:00:00.000Z"
  tags: ["user-management"]
  ---

  # Journal - User Management

  <!-- prefix: UM -->

  ## Captures

  ## Discussions

  ### UM-D001 - Schema decision

  `created:2025-10-24`

  Chose `uuid` over autoincrement integer for `id` to prevent enumeration.
  API route `/api/users` completed. Next agent should wire frontend table.
  ```

- **`research/`**: (Auxiliary) Dedicated space for feature-local decision records (ADRs).

**Traceability in action**: When the agent writes code, every major function gets a `@see` backlink to the spec or task that required it. This is how AFX eliminates orphaned code.

```typescript
// ✅ AFX-compliant: every function is traceable back to its requirement

/**
 * @see docs/specs/user-auth/spec.md [FR-1]
 * @see docs/specs/user-auth/design.md [DES-AUTH]
 */
export async function generateVerificationToken(email: string): Promise<string> {
  // Implementation...
}

/**
 * @see docs/specs/user-auth/spec.md [FR-2]
 * @see docs/specs/user-auth/design.md [DES-API]
 */
export async function signInWithEmail(data: SignInSchema) {
  // Implementation...
}
```

> **Looking for the full templates or a working example?**
>
> 1. Templates are bundled inside each skill's `assets/` directory (e.g., `skills/agenticflowx/afx-spec/assets/spec-template.md`) for the exact YAML frontmatter and document structures expected by AFX coding agents.
> 2. Explore the [`examples/minimal-project/`](examples/minimal-project/) directory to see how a complete AFX continuous-development environment is structured in practice.

## Global Context vs Local Context

AFX prevents AI context window bloat and conflicting instructions by separating global rules from local rules.

```mermaid
graph TD
    A[CLAUDE.md<br/>Global Brain] -->|System-wide Tokens<br/>Tailwind, Shadcn, Colors| C[AI Session]
    B[docs/specs/*/design.md<br/>Feature Brain] -->|Specific Layouts<br/>Grid, Forms, Composition| C

    style A fill:#e1f5ff
    style B fill:#e1f5ff
    style C fill:#d1e7dd
```

<details>
<summary><strong>Commands reference</strong></summary>

### Context & Navigation

**`/afx-next`** - Context-aware guidance
Analyzes your project state and tells you exactly what to work on next. Checks for unapproved specs, incomplete tasks, pending verifications, and stale sessions.

**`/afx-discover [capabilities|scripts|tools|project]`** - Project intelligence
Scans your codebase to understand build systems, test runners, package managers, and available tooling. Claude learns how to build, test, and deploy your project.

**`/afx-spec validate|discuss|review|approve`** - Specification management (owns `spec.md`)

**`/afx-design author|validate|review|approve`** - Technical design authoring, validation, and approval

### Development

**`/afx-dash new|refine|code|verify|graduate`** - Purpose + tasks for surgical changes and bug fixes

**`/afx-sprint new|spec|design|task|code|verify|graduate`** - Single-document SDD for focused feature work

**`/afx-task plan|pick|code|verify|complete|sync`** - Implementation lifecycle — plan, pick, code, verify, complete, sync

**`/afx-dev debug|refactor|review|test|optimize`** - Advanced diagnostics — debug, refactor, review, test, optimize

**`/afx-scaffold spec|research|adr <name>`** - Scaffold new work

**`/afx-adr create|review|list|supersede`** - ADR management

### Verification

**`/afx-check path|trace|links|deps|coverage`** - Quality gates

- `path` - **BLOCKING GATE**: Trace execution from UI → business logic → database
- `trace` - Verify all code has valid `@see` annotations
- `links` - Check spec integrity and cross-references
- `deps` - Check dependency health and compatibility
- `coverage` - Measure spec-to-code coverage

**`/afx-hello`** - Environment diagnostics and installation verification

### Session Management

**`/afx-session note|log|recap|promote|capture`** - Discussion capture and context preservation

**`/afx-context save|load`** - Context transitions
Package current context for transfer to another agent or future session. Includes spec state, task progress, verification status, and discussion history.

### Reporting

**`/afx-report orphans|coverage|stale`** - Traceability metrics and project health

</details>

## Example Workflow

```
afx-spec create → afx-spec approve → afx-design author → afx-design approve
  → afx-task plan → afx-task pick → afx-task code → afx-check path → afx-task complete
                          ↑                                                |
                          └────────── afx-next (resume next session) ──────┘
```

> **Faster start?** Use `/afx-dash new <change>` for purpose + tasks, or `/afx-sprint new <feature>` for spec + design + tasks in one document. Both preserve a clear graduation path when scope grows.

## Reality Check: Working with LLMs

> **Important caveat**: The skills driving these AFX commands are still a work in progress and are rapidly evolving.

From extensive experience, we know that LLMs (like Claude, Codex, and others) can sometimes "drift" or hallucinate, even when provided with heavy instructions and stringent AFX guidelines. There will inevitably be times when tools and commands do not execute exactly as expected.

As a user, you should anticipate a hybrid workflow. You will often need to use a mix of strict AFX slash commands (e.g., `/afx-spec review`) combined with your own **on-the-fly custom prompting** to course-correct the agent when it loses context or drifts from the instructions. AFX provides the crucial rails, but you are still the driver.

---

## Standards & References

AFX's template system is a pragmatic hybrid of established industry standards:

- [IEEE 830 / ISO/IEC/IEEE 29148](https://standards.ieee.org/ieee/29148/6937/) -- Software Requirements Specification structure, adapted for agile feature-level specs
- [MoSCoW (Dai Clegg, 1994 / DSDM)](https://en.wikipedia.org/wiki/MoSCoW_method) -- Requirement prioritization: Must Have / Should Have / Could Have / Won't Have
- [User Stories (Mike Cohn / XP)](https://www.mountaingoatsoftware.com/agile/user-stories) -- Connextra format: "As a [role], I want [feature], So that [benefit]"
- [C4 Model (Simon Brown)](https://c4model.com/) -- Software architecture diagram levels (Context, Container, Component, Code)
- [ADR (Michael Nygard, 2011)](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) -- Architecture Decision Records: Context, Decision, Consequences
- [WBS (PMI PMBOK Guide)](https://en.wikipedia.org/wiki/Work_breakdown_structure) -- Work Breakdown Structure for hierarchical task decomposition
- [Traceability Matrix (IEEE 29148 / DO-178C)](https://standards.ieee.org/ieee/29148/6937/) -- Cross-reference mapping from Requirements to Design to Code

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting PRs.

## Privacy and support

Workflow skills can read project data, write local artifacts, and use your agent's tools to interact with external services such as GitHub when requested. See [privacy and data handling](PRIVACY.md) for storage, retention, and transfer details. For help, use [AFX support](https://github.com/AgenticFlowX/afx/issues); avoid posting secrets or sensitive personal data in public issues.

## License

MIT License - see [LICENSE](LICENSE) for details.

## Acknowledgments

AFX was developed as part of real-world production projects and refined through extensive use with Claude Code, Codex, and GitHub Copilot.
