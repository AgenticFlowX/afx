# Product quality review

## Starter prompt

> Check <journey> as <role> on <approved build and disposable fixture>. Read <design, prototype or task> for expected controls and wording. Use the real interface. Before clicking, tell me what is confusing or missing. Inspect the changed screen after each meaningful action, including <narrowest supported view> with realistic long text. Try a mistake and recovery. Reopen the result. Report defects, usability concerns, unreviewed states and cleanup separately. Leave fixes and sign-off to the owning workflow.

Use the project format first. Fill known values from the current context. Ask only for a missing detail that affects safety or the result. Use just the relevant rows for a small change. Reviewing an existing screenshot cannot establish interaction, persistence or recovery.

## Review outline

**Outcome** — <goal reached, main friction and highest-impact next action>

**Scope** — <build, role, fixture, source, viewport, theme, input method and operator>

| Check | Verdict | What I inspected and observed | Evidence or gap |
| --- | --- | --- | --- |
| Function | | <visible action, readback and failure path> | |
| Visual quality | | <required icons, alignment, button padding, wrapping, overlap> | |
| Usability | | <discoverability, wording, feedback and recovery> | |
| Accessibility | | <focus order, names, keyboard access and measured contrast where available> | |

Use Pass, Fail, Blocked or Not run for each applicable criterion. Missing required proof prevents an overall pass. Keep captured but unreviewed states explicit.

**Finding** — <existing ID or local reference> · <severity> · <screen and control> · <new, existing or unknown origin>

- Reproduce — <shortest actions and viewport>
- Expected and observed — <source and visible difference>
- Impact — <what becomes difficult or impossible>
- Disposition — <fix now if authorised, track, suggest, accepted exception or needs review> · <owner>
- Evidence and retest — <sanitised reference, original failure, new result and adjacent check>

**Finish** — <what was restored, unresolved checks and residual state>. No Human sign-off is implied.
