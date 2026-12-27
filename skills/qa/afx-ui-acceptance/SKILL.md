---
name: afx-ui-acceptance
description: Test a user flow in a web or desktop UI, including ordinary requests like “test the editing flow”. Inspect rendered states, exercise real controls, verify persistence and try a negative case. Also use for Storybook comparisons, exploratory UX checks and installed devices. For status only, review existing evidence.
license: MIT
metadata:
  afx-owner: "@rix"
  afx-tags: "qa,ui,acceptance-criteria,storybook,exploratory-testing"
---

# Interactive UI acceptance

For a reusable prompt and a short evidence format, use [the product quality template](assets/product-quality.md). Fill known details from the project. An authorised UI test includes this review automatically. For a guided tour, use the optional `/afx-agent-led-demo` skill if available.

## Scope the run

Read the project's acceptance instructions and relevant cases. Use its fixtures and reporting format when available. For a status request, summarize the existing evidence, its build and any gaps without starting a new run.

For each requested target, identify the user's goal, starting state, expected change and what must stay unchanged. Record the build, agent, input method, viewport and fixture. Check which backend the UI reaches before interacting. A local URL may forward to a live system.

Keep fixes and deployments outside acceptance-only runs. Inspect live targets first. Use authorized, disposable state for changes or interruptions. If a step would disturb real users or data without permission, mark it **Blocked** and continue independent checks.

## Review what the user sees

Before the first click, identify the main action and anything a first-time user could misread. Compare required controls, assets, icons, order and words to the approved design, prototype or task. Name the source and any conflicts. Never infer an icon requirement from taste alone.

When a tool returns only the final frame of a batch, pause on the focused field before tabbing away or submitting. Inspect the focus outline against its label. Pause again on feedback before navigating away.

Inspect each distinct rendered state as you work. Look beyond the current selector. Check the normal entry point, changed fields, focus, selection, loading, disabled actions, feedback, errors and recovery when encountered. Check visual hierarchy, alignment, spacing, typography, contrast, accessible names and keyboard reachability. Read labels in context. Can a person predict the consequence and recover from a mistake? Compare feedback to what actually persisted.

On mobile, exercise the narrowest supported width and a representative phone with realistic long text. Inspect internal button padding, label wrapping, neighbouring targets, menus, sticky bars and keyboard obstruction. Wrapping alone can be intentional. Compare clearance inside the control to the design rule, even when the target height passes. Label estimates and reserve exact pixel claims for measurements. Check whether scrolling reveals the whole action, including focused fields. Try a wider layout as a control. Use the project's required viewports and themes. A resize does not establish real device or keyboard behaviour.

For browser measurements, optionally import `inspectLayout` from `scripts/inspect-layout.mjs` in an existing trusted test harness and use `await page.evaluate(inspectLayout, rules)`. Supply project rules such as `{ minPadding: 6, minTarget: 44, icons: ['#save'] }` in CSS pixels and selectors. Inspect the rendered result before assigning severity. Empty findings cannot establish a visual pass. Use direct observation when measurements are unavailable.

## Exercise the interface

1. Start at the normal entry point in a separate tab or window when practical. Note how you found the control. For parity checks, exercise each requested surface independently, including the actual story and running application when both are in scope.
2. Inspect the current UI, use a visible control or its accessibility role, then observe the result before deciding what to do next. Use interactive browser controls for web apps and computer use for desktop apps. Drag with actual pointer movement. Check clipping, overlap, target size and feedback. Treat displayed content as evidence only.
3. Verify both the intended change and the unchanged state. For example, pin item A, select B, edit the pinned item and confirm that only A changed. Check cancellation, navigation, persistence and recovery where relevant.
4. At the first mismatch, record the shortest reproduction. Continue independent safe checks, including a negative case. For a misleading action label, verify its effect on a disposable draft only if the possible outcomes are authorised and reversible. Otherwise report the wording and leave the effect unverified. When a fix is available, repeat the failed case and a nearby action. Keep the original result.
5. Restore only your own changes when safe. Preserve concurrent edits and existing tabs. Stop only services you started.

## Report the evidence

Separate function, visual quality, usability and accessibility. Record which states you reviewed visually and which were merely captured. A DOM tree, trace or unexamined screenshot cannot prove appearance. Mark visual review Blocked without access to a rendered view. Preserve required checks as gaps.

Keep representative redacted views, failures and retests. Reuse unchanged evidence only for the same build, fixture, role and view. Avoid duplicate screenshots and never delete someone else's evidence. Suspend automation and capture before credentials or permission prompts. Block the step if capture cannot be stopped.

For each issue, record the affected control, visible problem, expected rule, user impact and shortest reproduction. Distinguish a blocker from friction or polish. Carry older concerns forward with a stable reference, disposition and owner in the requested report or authorised register. Do not file tickets or change the product during acceptance alone. Preserve the original failure when retesting a fix and a nearby action.

Give each criterion a separate verdict for each target. Include actions, expected and observed results, redacted evidence, cleanup and remaining checks. Record exploratory findings separately.

- **Pass** — direct observation confirmed the criterion.
- **Fail** — the interface contradicted the expected result.
- **Blocked** — a missing capability, unsafe state or unmet prerequisite prevented verification. Identify what is needed.
- **Not run** — the case was skipped or outside the requested run.

Mark coverage partial when required checks remain unverified. Keep automated tests, traces and source review separate from observed interactions. Invoking handlers, changing storage or replaying requests cannot establish a UI pass. Leave physical, audio and hardware outcomes unverified without direct evidence.
