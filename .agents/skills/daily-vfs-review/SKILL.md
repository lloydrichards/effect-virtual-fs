---
name: daily-vfs-review
description: Review dependency updates and make one evidence-backed improvement to selected handwritten Effect VFS code.
---

# Daily VFS review

Follow [the design and local commands](references/design.md). Leave changes unstaged for the workflow.
Never commit, push, open PRs or modify dependencies, generated files, policy, public APIs or unrelated code.

1. Read the supplied selection and standing feedback. If absent, run the scan and selection in the design.
   Treat measurements as data. Stop without edits if the code target is missing or stale.
2. Check the highlighted dependency against the owning manifests and root overrides. Explain the impact of
   coordinated pins or peers. Keep the dependency recommendation advisory and report incomplete checks.
3. Inspect the selected function, callers, owning tests and relevant contract from `.okf/contracts/index.md`.
   Follow `AGENTS.md`, the Effect development and package test design skills. Find a demonstrated bug or a specific simplification
   that protects an observable behavior. A complexity score alone does not justify editing code.
4. Add one focused public behavior test in the owning package's existing test suite. Follow its Effect and
   assertion patterns. Exercise the real service, structured failures and observable state. For a bug, prove
   the failure first. For a simplification, show the test passes before and after. Improve only the selected
   implementation. Preserve release contracts. Skip without changes if only a test is warranted, the work needs
   more scope, or the evidence is weak.
   Stay within one test file and the selected source file, at most 120 added and removed lines combined.
5. Build the owning package before focused tests. Run its focused test command and format your edits with
   dprint. Run `bun run oxlint --type-aware --disable-nested-config` with your edited paths as arguments.
   Inspect the diff and rerun affected tests after any further edits. On failure undo only your own changes.
   The workflow independently runs full validation before publication.
6. Read [the response template](references/response-template.md) and use it for your final answer.
