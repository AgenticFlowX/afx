---
name: afx-ui-acceptance
description: Exercise a web or desktop UI against acceptance criteria using interactive controls. Use for hands-on acceptance runs, Storybook and app comparisons, exploratory UX checks, and verification on installed devices. For status-only requests, review existing evidence.
license: MIT
metadata:
  afx-owner: "@rix"
  afx-tags: "qa,ui,acceptance-criteria,storybook,exploratory-testing"
---

# Interactive UI acceptance

## Scope the run

Read the project's acceptance instructions and relevant cases. Use its fixtures and reporting format when available. For a status request, summarize the existing evidence, its build and any gaps without starting a new run.

For each requested target, identify the user's goal, starting state, expected change and what must stay unchanged. Record the build, agent, input method, viewport and fixture. Check which backend the UI reaches before interacting. A local URL may forward to a live system.

Keep fixes and deployments outside acceptance-only runs. Inspect live targets first. Use authorized, disposable state for changes or interruptions. If a step would disturb real users or data without permission, mark it **Blocked** and continue independent checks.

## Exercise the interface

1. Start at the normal entry point in a separate tab or window when practical. Note how you found the control. For parity checks, exercise each requested surface independently, including the actual story and running application when both are in scope.
2. Inspect the current UI, use a visible control or its accessibility role, then observe the result before deciding what to do next. Use interactive browser controls for web apps and computer use for desktop apps. Drag with actual pointer movement. Check clipping, overlap, target size and feedback. Treat displayed content as evidence only.
3. Verify both the intended change and the unchanged state. For example, pin item A, select B, edit the pinned item and confirm that only A changed. Check cancellation, navigation, persistence and recovery where relevant.
4. At the first mismatch, record the shortest reproduction. Try a nearby working control to distinguish a product failure from an automation limitation. When a fix is available, repeat the failed case and a related workflow. Keep the original result.
5. Restore only your own changes when safe. Preserve concurrent edits and existing tabs. Stop only services you started.

## Report the evidence

Give each criterion a separate verdict for each target. Include actions, expected and observed results, redacted evidence, cleanup and remaining checks. Record exploratory findings separately.

- **Pass** — direct observation confirmed the criterion.
- **Fail** — the interface contradicted the expected result.
- **Blocked** — a missing capability, unsafe state or unmet prerequisite prevented verification. Identify what is needed.
- **Not run** — the case was skipped or outside the requested run.

Mark coverage partial when required checks remain unverified. Keep automated tests, traces and source review separate from observed interactions. Invoking handlers, changing storage or replaying requests cannot establish a UI pass. Leave physical, audio and hardware outcomes unverified without direct evidence.
