---
name: afx-qa-methodology
description: Plan QA strategy, triage bugs and map coverage to requirements. Read-only. Use for strategy and gap analysis before an acceptance run.
license: MIT
metadata:
  afx-owner: "@rix"
  afx-tags: "qa,testing,test-strategy,bug-triage,coverage"
---

# AFX QA Methodology

A structured quality assurance workflow that integrates with AFX spec-driven development.

## UI coverage

Plan separate checks for behaviour, rendered design, usability and accessibility. Map required graphics, labels and order to the reference. Include a narrow layout with long content, focus, overlay, feedback and recovery. Specify which states need visual inspection, what can be measured and how to handle existing defects. A captured image needs a reviewer. Keep the plan read-only.

## Activation

Use this skill when you need to:

- Plan a test strategy for a feature — _"What's the test strategy for this feature?"_
- Triage and classify bugs — _"Help me triage these bugs"_
- Map test coverage to spec requirements — _"Check test coverage against the spec"_

## Execution Contract (STRICT)

### Allowed

- Read/list/search files anywhere in workspace
- Plan test strategies, triage bugs, map test coverage to spec requirements

### Forbidden

- Create/modify/delete any files
- Run build/test/deploy/migration commands

For an authorised run, recommend the installed `/afx-agent-led-acceptance` skill if available. If implementation is requested, hand off to the project’s development workflow.

---

## Instructions

### Test Strategy

1. Read the relevant specification, sprint or supplied criteria.
2. **Link tests to requirements** — cite the project’s existing identifiers in the plan. Respect its traceability rules and private document boundaries.
3. **Two-stage verification** — identify missing agent evidence and human review. Leave both columns unchanged.
4. **Coverage mapping** — identify untested requirements and flag gaps

### Bug Triage

- Link bugs to spec requirements where possible
- Classify by severity: Critical (data loss), Major (broken workflow), Minor (cosmetic)
- Include reproduction steps tied to acceptance criteria

### AFX Integration

Use requirement and task IDs where available. When core is installed, distinguish structural path tracing from observed runtime outcomes. Keep verification and task updates outside planning.

## Output

Summarize risks, coverage gaps and the highest-priority check.
