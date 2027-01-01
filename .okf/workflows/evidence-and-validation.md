---
type: Workflow
title: Evidence and validation
description: Defines how changes are verified, how regressions earn durable evidence, and which routine outputs are discarded.
status: stable
tags: [testing, evidence, validation]
sources:
  - id: pr-validation
    resource: ../../.github/workflows/pr-validation.yml
    title: Pull request validation workflow
  - resource: ../../tools/checks/validate.mjs
    title: Shared local and CI validation sequence
  - resource: ../../tools/jev/README.md
    title: JEV preview, data selection and opt-in billing
  - resource: ../../.github/workflows/jev.yml
    title: Optional semantic review of pull requests
  - resource: ../../tools/checks/lint-audit.mjs
    title: Full-file audit and area accounting
  - resource: ../../tools/oxlint/coverage.json
    title: Progressive rule coverage
  - resource: ../../tools/checks/lint-edit.mjs
    title: Changed-file Oxlint feedback after a Codex patch
  - resource: ../../.husky/pre-commit
    title: Staged formatting hook
  - resource: ../../.husky/pre-push
    title: Read-only push checks
  - id: package-scripts
    resource: ../../package.json
    title: Repository scripts
  - resource: ../decisions/repository-validation.md
    title: Repository validation policy
  - id: docs-playground
    resource: ../../apps/docs/package.json
    title: Playground command and browser tests
  - resource: ../../.github/workflows/docs-browser.yml
    title: Built documentation browser smoke workflow
  - id: nfs-gate
    resource: ../../.github/workflows/nfs-linux-mount.yml
    title: Label-gated privileged NFS mount workflow
  - id: nfs-pynfs
    resource: ../../.github/workflows/nfs-pynfs.yml
    title: Pinned pynfs pull-request workflow
  - id: sqlite-hosted-gate
    resource: ../../.github/workflows/sqlite-crash-gate.yml
    title: Hosted SQLite process and I/O fault gate
  - id: sqlite-vm-gate
    resource: ../../packages/persistence/scripts/utm-vm-crash-gate.sh
    title: Local UTM guest OS hard-stop gate
generated: { by: codex/okf, at: "2027-01-01T13:45:15+01:00" }
---

# Evidence and validation

Claims should be no broader than the check that supports them. A passing type consumer proves selected API composition, not filesystem behavior. A browser-target bundle proves bundling, not browser runtime operation. A focused regression proves its observable case, not complete standards conformance.

For a behavior change, identify the requirement or accepted decision, add a focused regression when appropriate, prove that the regression fails for the intended defect, repair narrowly, then run the relevant package and repository checks. Preserve structured errors and rejected-state invariants; do not validate behavior by parsing incidental error prose.

## Choose the validation level

The [repository validation policy](../decisions/repository-validation.md "constrains") owns the rules and exclusions.
Keep orchestration in one place and tests with the behavior they protect.

| Lifecycle             | Entry point                                                | Responsibility                                                                                                       |
| --------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Install               | `prepare` and `postprepare`                                | Patch the pinned Effect compiler integrations and install Husky hooks.                                               |
| Before commit         | `lint-staged`                                              | Format staged source files. Do not build, execute suites or run type-aware lint against possibly stale declarations. |
| Before push           | `bun run check`                                            | Check formatting, workspace/export inventory, dependency direction and runtime cycles without modifying files.       |
| Local full validation | `bun run validate`                                         | Run the same ordered sequence as the main CI job.                                                                    |
| Pull request CI       | Frozen install, policy comparison, then `bun run validate` | Validate the published commit tree with the pinned toolchain. Hooks provide feedback; CI is authoritative.           |
| Runtime qualification | Dedicated CI jobs                                          | Exercise native Node, host filesystem, protocol and persistence contracts under their required environments.         |
| Release               | Changesets workflow                                        | Version and publish built packages after review and validation.                                                      |

```mermaid
flowchart TD
  Install["Install: compiler patch and hooks"] --> Commit["Commit: staged formatting"]
  Commit --> Push["Push: read-only repository checks"]
  Push --> CI["PR: shared full validation"]
  CI --> Runtime["Pinned runtime and host qualification"]
```

## Run the checks once at their owning layer

`bun run validate --list` shows the shared sequence without executing it. Full validation runs fast repository checks,
build, lint, library export checks, Effect diagnostics, type checking, tests, documentation, packed consumers and generated-reference verification.
Build before type-aware lint and consumer checks because packages export declarations from `dist`.

- `bun run check` is the fast read-only repository gate. After a build, `bun run lint` runs type-aware Oxlint.
  Codex runs the same rules on edited JavaScript and TypeScript files after a patch. Rebuild when exported declarations change.
- `bun run lint:dead` checks the published libraries for unused files and exports. `bun run lint:complexity` reports
  production complexity for review. Use the reported file and function to inspect the underlying code.
- `bun run lint:effects` discovers applicable workspaces and accepts a workspace directory or package name for a focused run.
- `bun run type-check` checks the typed Oxlint configuration, lint implementation and workspace type contracts. Preview qualification retains its scoped
  type, regeneration and standalone schema-consumer checks.
- `bun run test` runs the tooling contracts and the shared runtime suites. `bun run test:tooling` is the focused policy suite:
  isolated lint fixtures, package/export checks, architecture checks and the docs workspace's documentation checker tests.
  The runtime phase also runs the docs playground controller against real virtual volumes.
- `bun run docs:check` validates metadata, regenerates the API reference, checks page ownership and compiles examples.
  It runs examples with expected output, including the marked Getting Started snippet, and validates internal links and
  fragments in the prerendered HTML. Build the docs before running this command. Mark a runnable guide snippet with
  `{/* checked-example */}` immediately before the TypeScript fence and put the published output in the next `text` fence. Docs build and dev commands do not implicitly run this validation suite.
- The packed-consumer phase imports published exports with TypeScript 5.9.3 and 7.1.2. Core's inference assertions live in
  its existing NodeNext consumer fixture. Those compiler versions are qualified separately, not as a continuous range.
- The final generated-reference check requires intended API page changes to be committed. While editing, review the
  generated diff and verify regeneration is repeatable before committing it.

Repository check implementations and their tests live under `tools/checks`. Lint implementations, accepted/rejected fixtures
and their runner live under `tools/oxlint`. Documentation checks and tests belong to the docs workspace. `scripts` retains
operator tooling, not another validation entrypoint. Do not retain inline self-tests inside a check runner or create a new
fixture directory when an existing consumer or contract suite owns that behavior.

## Increase lint coverage

The fast gate includes `bun run lint:integrity`. Locally it compares working changes with HEAD. Set
`ANTI_SLOP_BASE` to the parent revision to include committed changes. CI fetches history and supplies the PR base
SHA. It also runs the comparison independently of the package scripts. A missing comparison revision fails integrity.

After building, use `bun run lint:audit --json` to inspect full-file counts and locations for registered rules.
`bun run lint:ratchet --rule typescript/no-explicit-any --area nfs` lists one scope. The audit includes tracked
and non-ignored new files, skips the root lint exclusions and requires exactly one owner per input. Findings are
informational. Invalid filters, missing files in the report and unexpected diagnostics fail the audit.

Register default-option rules in the coverage file and exercise accepted and rejected cases in the lint suite.
The runner enables type information for TypeScript rules and checks the number of files in each report.
Use `"audit"` to measure, an array of area names to enforce whole files in clean areas, and `"all"` to finish.
Wrapped rules also enforce changed lines outside promoted areas. Native rules only run in promoted areas during rollout.
Compare a stack with `ANTI_SLOP_BASE=<parent-sha> bun run lint`. Without a base, local comparisons use HEAD.
A missing diff triggers a full scan. Existing VFS overrides and preview generation ownership still apply.

## Semantic review

`bun run check:jev` runs the type checker and offline JEV tests during tooling validation. `bun run lint:jev`
previews the eligible source locally. A live review sends numbered source including comments to OpenAI and incurs
charges. The JEV reviewer splits large files into line ranges. Each request sees only
its own excerpt. A file counts as complete when every selected part has answers. Keep review advisory and separate from
validation. Automatic paid review requires explicit repository opt-in.
Check the reported coverage, including deferred files, before interpreting a clean review.

## Workspace qualification

Applications whose build script only invoked `tsc --noEmit` use their type-check task instead. A build task produces actual
artifacts. Scratchpad experiments remain type-checked, but an empty test registration does not count as a suite.

Library builds and lint tooling require unused-local and unused-parameter checks. Runtime namespaces remain supported;
`erasableSyntaxOnly` requires a separate compatibility decision. Retain regression tests, protocol baselines, package probes
and runtime fixtures when they protect a distinct contract. Similar filenames or small test files are not evidence that
coverage is disposable.

The docs Browser Mode suite uses Vitest's Playwright provider and a local preview of the built site. It checks prerendered
routes with JavaScript disabled, restores and runs a Playground checkpoint, and follows the Image Tile Workshop through
a worker handoff and PNG export. Chromium covers Playground timeout recovery and Workshop output across tile grids.
Chromium and WebKit both check that a queued write from a failed Playground worker cannot change its replacement workspace.
Browser commands open top-level pages so navigation and cross-origin isolation use the production preview headers.
Build with `bun run build --filter=@effect-vfs/docs` and install both browsers with `bun x playwright install chromium webkit` from
`apps/docs`. Run `bun run --cwd apps/docs test:browser`. The docs browser workflow runs the same suite on relevant pull requests.

Demo smoke checks use the documented entry point and real package dependencies with local fixtures. The shared Bun
suite covers the Virtual Build CLI, Overlay walkthrough, Agent Tools MCP servers and the Alchemy notebook HTTP handler.
The pinned Node workbench job starts the built app and sends Compile and Run commands over HTTP RPC.

The main PR job uses Bun 1.4.4 and keeps benchmark correctness smoke checks after full validation. Privileged, credentialed
and live-service checks remain explicit operator commands or dedicated CI jobs; do not add them to Git hooks or generic
validation.

Separate jobs target Ubuntu 24.04. The host filesystem contract runs on Node 24.21.0. The direct Node provider, mounted filesystem, and TypeScript workbench jobs run on Node 26.11.1. Record the runtime each check exercised when citing its results.

Outside the main workflow, the NFS Linux mount gate is a separate workflow that runs on demand or when a pull request carries the `nfs-gate` label, and records the kernel client it ran against. The unprivileged pinned pynfs gate runs as its own workflow on pull requests that change the core, the NFS package, or the preview app, and fails on any difference from the classified known-failures file. The [NFS interoperability and fault evidence decision](../decisions/nfs/nfs-interoperability-evidence.md "refined by") fixes which NFS checks run where.

SQLite failure qualification has two separate gates. The opt-in hosted Linux workflow repeats process death, a real disk-full write, and injected SQLite VFS write and sync failures. A local UTM script forcibly stops a dedicated Linux guest between a provider write and recovery, retaining its virtual disk across boots. Both record the actual runtime and storage configuration. Neither a green hosted runner nor a VM hard stop proves physical power-loss durability; lost or reordered writes require a separate fault model, and a finite rollback-journal and temporary-file policy is still open.

Retain evidence only when its conclusion still changes present design, use, testing, or maintenance. Suitable retained evidence includes a reproducible regression probe, a measurement supporting an active limit, or an interoperability trace supporting a capability claim. Do not retain routine green logs, historical test counts, local timings, milestone chronology, or environment snapshots merely as history; Git already preserves those.

Record current caveats beside the claim they constrain. The [current validation ledger](../evidence/current-validation.md "summarized by") captures only cross-cutting conclusions that remain relevant.
