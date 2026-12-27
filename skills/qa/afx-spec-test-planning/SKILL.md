---
name: afx-spec-test-planning
description: Derive a read-only test plan from a specification, sprint or supplied acceptance criteria. Map criteria to assertions and identify gaps without running tests.
license: MIT
metadata:
  afx-owner: "@rix"
  afx-tags: "qa,test-planning,spec-tracing,acceptance-criteria"
---

# AFX Spec Test Planning

Plan tests by deriving them directly from spec requirements and acceptance criteria.

## UI coverage

Plan separate checks for behaviour, rendered design, usability and accessibility. Map required graphics, labels and order to the reference. Include a narrow layout with long content, focus, overlay, feedback and recovery. Specify which states need visual inspection, what can be measured and how to handle existing defects. A captured image needs a reviewer. Keep the plan read-only.

## Activation

Use this skill when you need to:

- Derive tests from spec requirements — _"Create a test plan from this spec"_
- Map tests to acceptance criteria — _"What tests do I need for these requirements?"_
- Detect gaps in test coverage — _"Find gaps in my test coverage"_

## Execution Contract (STRICT)

### Allowed

- Read/list/search files anywhere in workspace
- Derive test plans from specs, map acceptance criteria, detect coverage gaps

### Forbidden

- Create/modify/delete any files
- Run build/test/deploy/migration commands

For an authorised run, recommend the installed `/afx-agent-led-acceptance` skill if available. If implementation is requested, hand off to the project’s development workflow.

---

## Instructions

### Derive Tests from Spec

1. Read the relevant specification, sprint or supplied criteria.
2. For each available requirement, derive one or more test cases.
3. For each acceptance criteria item, derive at least one assertion
4. Document the mapping:

   | Requirement | Test Case              | Type        | Status  |
   | ----------- | ---------------------- | ----------- | ------- |
   | FR-1        | test_user_login        | Integration | Pending |
   | NFR-1       | test_login_latency_p95 | Performance | Pending |

### Test File Structure

Where the project uses inline traceability, show an example with its existing public references. Omit private paths.

```typescript
/**
 * @see docs/specs/{feature}/spec.md#FR-1
 * @see docs/specs/{feature}/tasks.md#3.1-write-login-tests
 */
describe('User Login', () => { ... });
```

### Gap Detection

After planning, check for:

- Requirements without test cases
- Test cases without requirement links
- Acceptance criteria without assertions

### AFX Integration

Use requirement and task IDs where available. When core is installed, distinguish structural path tracing from observed runtime outcomes. Keep verification and task updates outside planning.

## Output

Return the test plan, uncovered criteria and any prerequisites.
