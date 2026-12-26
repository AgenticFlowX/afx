# AFX for Codex and Claude Code

## Ask the agent

Use Git and Node.js 22 or later on a machine approved for AFX. Open a reviewed workflow checkout and ask the agent to read [the setup skill](../../skills/setup/afx-setup/SKILL.md).

> Set up AFX for Codex and Claude Code from this reviewed checkout. Preview the changes, apply them and verify the result. Leave my projects and personal instructions alone.

If you have only the `afx-setup` folder, point the agent at its `SKILL.md` and specify a trusted local clone of [AgenticFlowX/afx](https://github.com/AgenticFlowX/afx). The helper reads committed files from Git and can use the standalone setup skill with earlier revisions that already include Agent-Led Acceptance and the capacity helper.

In a new session use `$afx-setup check` in Codex or `/afx-setup check` in Claude Code. Use `update` to apply the current reviewed commit from the remembered checkout. Request a fast-forward separately if that checkout needs updating. Use `rollback` to undo the last change.

## Run directly

From `skills/setup/afx-setup`, run the following commands. A standalone copy needs `--source "path to trusted checkout"` for the initial check and apply. An installed copy remembers its source on this machine.

```sh
node scripts/setup.mjs check
node scripts/setup.mjs apply --revision "<full commit from check>"
node scripts/setup.mjs check
```

The first command previews the link changes. The last should report zero pending. To use just one tool append `--codex` or `--claude` to each command. The helper does not fetch code or install packages.

- The installer links all included skills, including the QA pack, to a private snapshot under `~/.local/share/afx/releases/`. Windows uses directory junctions. Use local storage and set up WSL separately inside Linux.
- [Codex](https://developers.openai.com/codex/skills/) uses `~/.agents/skills` on a fresh machine. An existing AFX installation under `~/.codex/skills` keeps its location. [Claude Code](https://code.claude.com/docs/en/skills) uses `~/.claude/skills`. Other compatible tools may also discover shared skills.
- Existing manual copies, edited skills, unexpected links and custom host directories require review. Keep your backups. The installer leaves unrelated skills and skills missing from a newer revision in place. It never edits project files, provider settings or instructions.
- Pick one distribution per skill. Check for duplicate Claude plugins and project overrides. The VS Code extension has its own bundled version.

## Verify in a fresh session

Ask the agent to locate `afx-agent-led-acceptance` and report its source and first safety check without launching anything. In AFX for VS Code refresh Settings → Skills and check the source separately.

To compare a project's top-level skill copies with the selected revision, run `node scripts/setup.mjs check --project "path to trusted project"`. Review differences with the project owner. Matching bytes alone cannot prove which source runs.

## Undo

Run `node scripts/setup.mjs rollback` to reverse the **last link-changing apply** across the providers it affected. A repeat apply with zero changes preserves that record. A first-install rollback removes only the links it created. Snapshots stay on disk. Rollback stops if the recorded links or their skill files changed.

If a process was interrupted, check for an active installer before investigating `portable.lock` or `portable-pending.json` in `~/.local/share/afx`. Preserve those records and compare each link with its recorded source and destination before manual recovery.

## Optional working agreement

If permitted, adapt the following in your work environment's existing instructions. Keep personal settings, accounts, evidence and paths on the original machine.

> Follow the owning repository's policies, hooks and approvals. Give status from existing evidence. Check other writers, CPU, memory, disk and known provider limits before expensive jobs. Run one heavy job at a time. Leave unknown limits unknown. Use disposable test data, pause input and capture for human permissions or passwords, verify saved results after reopening and clean up your fixtures. Prefer a title-only Conventional Commit when authorised. Close only verified tasks and leave human sign-off to a person.

For optional coordination, the snapshot includes `capacity.mjs` and `afx-git-workflow/scripts/tracker.mjs`. Choose a machine-local slot and tracker with your team. Neither helper runs during installation.
