---
type: Decision
title: Repository validation policy
description: Defines Effect-aligned validation coverage, public contracts, tooling checks, and compiler qualification.
status: stable
tags: [tooling, effect, validation, public-api]
sources:
  - resource: ../../tools/checks/repository.mjs
    title: Workspace classification and export discovery
  - resource: ../../packages/config-typescript/base.json
    title: Shared Effect diagnostic policy and scoped exceptions
  - resource: ../../oxlint.config.ts
    title: Native Oxlint configuration derived from the shared diagnostic policy
  - resource: ../../tools/checks/lint-integrity.mjs
    title: Compare policy declarations with the immediate base
  - resource: ../../tools/checks/test/lint-integrity.test.mjs
    title: Coverage promotions and regression cases
  - resource: ../../tools/checks/library-exports.mjs
    title: Production library export checks
  - resource: ../../.fallowrc.json
    title: Fallow entry points and production scope
  - resource: ../../tools/checks/effects.mjs
    title: Workspace-derived Effect diagnostics
  - resource: ../../tools/checks/boundaries.mjs
    title: Source import graph and package direction checks
  - resource: ../../tools/checks/consumers.mjs
    title: Packed consumer compiler checks
  - resource: ../../tools/oxlint/coverage.json
    title: Audit candidates and blocking areas by rule
  - resource: ../../tools/oxlint/boundary-audit.config.ts
    title: Focused boundary lint checks
  - resource: ../../tools/oxlint/test/run.mjs
    title: Isolated custom lint fixtures
  - resource: ../../tools/oxlint/test/performance-semantics.test.mjs
    title: Array and reflection semantics that constrain lint advice
  - resource: ../../apps/docs/scripts/check-public-docs.ts
    title: Public declaration documentation checks
  - resource: ../../tools/oxlint/test/suppressions.mjs
    title: Root lint suppression and file participation fixtures
  - resource: ../../apps/docs/scripts/check-examples.ts
    title: Public example compiler and output checks
  - resource: ../../tools/oxlint/anti-slop/UPSTREAM.md
    title: Custom rule provenance and local contract
  - resource: ../../packages/effect-preview/upstream/manifest.json
    title: Imported engine provenance
generated: { by: codex/okf, at: "2027-01-01T13:43:06+01:00" }
---

# Repository validation policy

Follow Effect conventions with documented exceptions for VFS contracts and native integration requirements. Preserve
published names, export paths, signatures, brands, typed failures, service requirements and runtime behavior while tightening
validation. A breaking change needs a separate migration and release decision. Fix existing violations within each selected
scope before requiring a new check; do not accept new violations through a permanent historical baseline.

## Discover coverage from manifests

Workspace manifests discover packages and public exports. The policy registry classifies each workspace as a library,
application, generated snapshot or configuration package, records runtime requirements, and specifies allowed workspace
dependency directions. Missing classifications, stale entries and unexplained exclusions fail validation.

Each workspace declares how its tests run. The shared Bun suite derives its Vitest projects from the registry, and each
workspace test script selects its registered project. The registry also records workspace scripts for tooling suites,
dedicated runtime jobs and operator gates, or a reason for having no suite. Inventory validation checks that named
scripts exist in workspace manifests and that shared test scripts select their registered project. Entry points for
runtime jobs and operator gates follow the
[validation workflow](../workflows/evidence-and-validation.md).

Every published TypeScript module has a corresponding source, API page and packed-consumer import. Root barrels contain re-exports only and inherit
documentation from inventoried public defining modules. Local split exports are checked at their defining declarations. Configuration exports and package metadata have explicit dispositions.
Effect diagnostics run over every applicable workspace; JSON presets and generated preview code have reasoned exclusions.

## Check public contracts and the tooling itself

Public Effect operations state inputs, success values, typed failures and required services through an explicit binding type
or a supported fully annotated generator. Internal implementation helpers and tests do not need public API annotations.
An explicit internal alias annotation can express intentional identity ownership; consumer declaration checks determine
whether published types resolve. Do not reject all internal type names by string matching.

Prefer `unknown` for raw input. Schema decoders and type predicates may accept it directly. A use of a type predicate
can narrow the caller's value, and inline and named object contracts can express the same type. Lint rejects widening a known
value to a broad type, reasserting a widened local and returning an explicitly `unknown` parameter unchanged.
Use `bun run lint:audit-boundaries -- <path>` to run the widening and pass-through checks in isolation.

Require descriptions, stable-semver `@since` values and nonempty categories on public declarations. Members inherit metadata
from their owning declarations; re-exports require an inventoried public defining module. Validate supplied stability tags, but do
not invent stability promises for existing APIs. Local symbol links resolve to exports in the same module. HTTP links are checked for URL syntax, not remote existence.
Cross-module links and stricter member documentation can be added with corresponding checker coverage. Examples are compiled; examples with the supported output assertion convention are
executed and their output is compared under the selected runtime.

Custom lint rules have isolated accepted and rejected fixtures and a checked TypeScript implementation. Plain repository
tooling may use host filesystem APIs and process output. Native Node methods, Schema inputs, opaque identity and protocol
boundaries justify narrow exceptions when a general restriction would conflict with their contracts. A safety comment
explains an assertion; it does not prove it.

The array accumulator copy rule reports direct returns of a potentially growing concatenation when the reducer uses a fresh
array seed and its receiver resolves to an array literal. Native lint covers accumulating spreads. Review array fusion where
measurements warrant it. A rewrite must preserve sparse slots, callback order, callback indexes and the input array passed to
each callback. Use `Reflect.get` when the operation needs an explicit receiver, such as a proxy forwarding to an accessor.
These transformations require code review and have no automatic fixes.

Keep failures in the typed error channel in Effect generators. Reserve defects for invariant violations.
When translating a failure into another error, preserve its cause locally. Keep the diagnostics out of worker
messages and other serialized contracts that omit the original failure.

Use `bun run lint:audit` to measure candidates across the included files. The coverage registry records full checks,
area promotions and audit-only rules. Wrapped plugins also check changed lines outside promoted areas. Lint rejects explicit `any`, non-null assertions, the broad `Function` type and ambient `require` imports
throughout the lint scope. Check switches over finite unions exhaustively. Throw and reject with errors and treat promise
rejection inputs as unknown. The coverage registry lists the areas that also reject unsafe assignments, calls, arguments,
member access and returns. The Node test area, preview tooling and repository tooling still have untyped inputs.

Check an observable outcome in tests. Effect tests may return a local `Effect.fnUntraced` helper that performs the assertions.
Wait for a readiness signal instead of sleeping for a fixed interval. Keep timeout durations and missing retry filters advisory.
Runtime probes can require deadlines, and bounded retries can be appropriate when every failure is transient.

Enabled Oxlint rules report errors. Root Oxlint rejects unused disable directives. Keep suppressions scoped to the rules
that report a diagnostic on that code.
Remove stale rule names when an override already allows the operation. The suppression fixtures exercise the root
configuration on library, test, tooling, and generated paths, including whether lint processes each file.

Compare policy declarations with the merge base of HEAD and the immediate PR parent. Keep existing blocking rules,
plugin registrations, promoted areas, strict compiler checks, project inputs and validation commands. New exclusions
or changes to existing rule options need explicit policy review and a corresponding comparator test. Explain new
lint suppressions with named targets and a trailing `-- reason`. Describe the rejected call on a TypeScript negative
test. The comparison reads source as data. Review computed configuration, plugin implementations and CI edits separately.

Lint permits domain names such as `Shape`, ordinary `typeof` narrowing, and conditional property omission. Use Schema or
explicit validation at input boundaries. Typed promise checks catch an async callback passed to a synchronous API.
Handwritten library source also checks unnecessary conditions. Literal
infinite loops are permitted. Retain validation of runtime input and explain any type-analysis exception at the check.

Use Fallow to check unused files, value exports and type exports in handwritten library source. Treat published package
entry points as roots, including subpaths consumed outside this repository. Generated preview source has its own
qualification. Report production complexity independently so reviewers can assess whether a change to a large function
would improve its contract or its tests.

## Share Effect diagnostic configuration

The shared TypeScript preset owns Effect diagnostic severities and per-file exceptions. The editor keeps language-service
`diagnostics: false` because Oxlint owns interactive reporting. The dedicated diagnostic runner reads the same plugin settings
and enables diagnostics only for its pass. Oxlint derives native rule names and severities from that policy. Both passes use
the same experimental API allowlists.

Use untraced Effect function suggestions for library work. Require `effectFnOpportunity`, `lazyEffect` and `allOfMapToForEach`.
Keep native numeric operations available. For example, a native range check rejects a `NaN` minimum while Effect's
`Number.between` can accept the same input. Retain the opt-outs for native array, record and string APIs, global JSON,
structural Schema classes, error payload names,
Result conversion style and strict layer provision. These are policy or compatibility choices, not authorization for automatic
source rewrites. Keep the Result conversions, nominal branding and published error-field changes in separate implementation
or compatibility work.

Unstable API usage remains disabled, matching the upstream tooling reference and the repository's pinned Effect dependencies.
Experimental API use is an error. Allow modules by the name reported by Effect. The core preview adapters use the preview
filesystem module, and the runtime and synchronous adapters also use preview DateTime. The preview schema consumer check
uses Effect Codegen. Scope each allowlist to its consuming files.

Language-service override paths are relative to each workspace's tsconfig. All inventoried workspaces are two directories below
the repository root, so explicit `../../packages/core/...` paths identify the owning files. Use file patterns ending in actual
filenames or file extensions. Fixtures check that an allowed module still errors outside its approved files and that unapproved
experimental APIs and other correctness errors still surface in those files.

Pin `@effect/tsgo` with compatible TypeScript, Oxlint and oxlint-tsgolint versions. Installation patches both the compiler and
Oxlint through `prepare`; do not introduce a separate compiler version or experimental tsrs backend as part of a tooling update.

## Preserve dependency and generated ownership

With `verbatimModuleSyntax`, statement-level `import type` and `export type` declarations have no runtime edge, while
inline type-only specifiers retain an empty module load. Preserve those loads in the cycle graph. Enforce the [package dependency model](../architecture/package-dependency-model.md "implements")
in manifests and source imports. Reject cross-package relative imports, unsupported private package entrypoints, and host
runtime dependencies in the engine. Core's private preview integration is intentional. Export maps remain explicit allowlists.

Generated preview files remain owned by the pinned snapshot and generator. Regeneration, checksum, type, consumer and runtime
checks qualify them separately from handwritten style rules. The tooling reference is open_effect revision
`da0c792bb2b636fd5ee2b7eeeeb780ba6c321e04`; it is distinct from the imported engine revision in the preview manifest. Reuse upstream tooling only with compatible dependencies and recorded provenance.
The local documentation checker uses the existing ts-morph parser rather than importing private upstream tooling whose
declared TypeScript peer range excludes the repository compiler.

## Qualify consumer compilers without widening runtime claims

Import every published entrypoint from packed output with strict declaration checking and `skipLibCheck: false`, using
TypeScript 5.9.3 and 7.1.2. Verify inference, errors, environments and deliberate invalid API calls alongside imports.
These are selected verified compiler versions, not proof of a continuous support range. Core, memory and NFS declarations
are checked without ambient Node types. Node and persistence use explicit Node types; persistence's exported AWS client
types require them. Preserve existing browser-bundle checks and runtime-specific qualification; a compiler result does not
prove a runtime capability.

The [validation workflow](../workflows/evidence-and-validation.md "implemented by") owns command order and runtime gates.
Source restructuring follows a demonstrated responsibility or dependency problem, not maximum-file-size rules or a universal
requirement to move all implementations into internal modules.
