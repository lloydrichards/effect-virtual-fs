# Anti-slop provenance

Source repository: `https://github.com/dmmulroy/anti-slop`

Installed from: `/Users/lloyd/.agents/skills/install-anti-slop/assets/anti-slop`

Installed on: 2026-09-15

Upstream revision: `c44ef22ca116d0ba62a3ff663a0bd13a3f3fa40b`

The installed production files were verified byte-for-byte against that upstream revision before the local policy changes below. The SHA-256 digest of the sorted source-file checksums at installation time was `bdeaf164d84e90e8d0fcd43d2678dae246957637252582a380005e7e12375835`.

Installed plugin entry points:

- `tools/oxlint/anti-slop/index.ts`
- `tools/oxlint/anti-slop/effect/index.ts`

Intentional local policy deviations:

- Domain names such as `Shape`, runtime `typeof` checks, and conditional object spreads are allowed. Their spelling alone cannot establish a filesystem contract violation.
- `no-service-constructor-imports` is removed because Effect routinely imports ordinary `make*` factories across module boundaries; the rule inferred service ownership from names alone.
- Native typed rules own direct catch-tag dispatch. The custom rules recognize imported Effect handlers, report caught `reason` dispatch separately, and report one diagnostic for a same-subject chain of tag ternaries.
- `no-manual-tagged-construction` accepts `_tag` inside `systemError(...)` options because the installed Effect API requires that field.

The repository configuration exempts tests from manual tagged construction. Tests still require `SAFETY:` comments for non-const assertions, and deliberate chained assertions use targeted suppressions.

The nested `vendor/eslint-stylistic/UPSTREAM.md` records the provenance and adaptations for the vendored readability rule.

## Public contract checks

The local public-contract rules cover inline and separately exported values, local alias chains, and direct internal value re-exports. The Effect function rule recognizes named and default exports, direct and curried calls through Effect namespace imports and named imports, and stable local factory aliases. An operation can state its contract on the exported binding or on every generator input and its return type.

An explicit `typeof Internal.operation` annotation remains allowed. These syntax checks require declared ownership; clean consumer checks determine whether emitted declarations resolve without unavailable private dependencies. Internal type names alone do not establish an invalid published declaration.

Run `bun run test:tooling` to check accepted and rejected cases for every enabled custom rule. Fixtures and their runner live
in `tools/oxlint/test`, beside the implementation. The runner rejects unexpected diagnostics and failed subprocesses.
`bun run lint` only lints source; `bun run type-check` checks the plugin and vendored support code.

## Incremental enforcement

The mode wrapper, diff parser, error and location helpers come from
[effect-atproto e92e9cd4](https://github.com/lloydrichards/effect-atproto/tree/e92e9cd41679cba511740da797007b76903bc155/tools/oxlint/anti-slop),
adapted there from K-Mistele/anti-slop at `82550e3682368fc31b4490c3891f6c6c8e07436c` under the included MIT license.
Both local plugin entry points retain full diagnostic spans. Only explicitly enrolled rules use changed-line filtering.

## JEV

The questions, CLI, offline provider fixtures, usage estimates and synthetic benchmark in `tools/jev` are adapted
from [effect-atproto e92e9cd4](https://github.com/lloydrichards/effect-atproto/tree/e92e9cd41679cba511740da797007b76903bc155/tools/jev).
The original Effect and Martin Fowler questions come from K-Mistele/anti-slop at
`82550e3682368fc31b4490c3891f6c6c8e07436c` under the included MIT license. VFS uses its existing TypeScript compiler API,
excludes pinned preview and type fixtures, defers oversized files individually and adds questions and paired examples
for rejected mutations and byte-path identity.

## Effect lifetime and failure rules

Ported from [effect-atproto e92e9cd4](https://github.com/lloydrichards/effect-atproto/tree/e92e9cd41679cba511740da797007b76903bc155/tools/oxlint/anti-slop).
The local lifetime, redaction, concurrency and retry-filter checks share its import and static-value analysis.
We removed XRPC matching, adapted indexed access to the VFS compiler policy and retained the existing tagged-value helpers.
The local runtime includes only the helpers these rules use. Stream checks distinguish idle timeouts from termination.
The retry checks account for Effect's default infinite schedule and omitted retry counts.
Stream checks recognize periodic ticks and use the shared limit analysis for infinite take counts.
The failure and retry rules draw from K-Mistele/anti-slop at `82550e3682368fc31b4490c3891f6c6c8e07436c`.
The generator throw check is based on mpsuesser/oxlint-plugin-effect at `3d2203ac73295da5a6242ec7c85c51856e87e861`.

The selected runtime, stream and recovery checks in `vendor/effect-oxlint` originate in
[Effect Oxlint 0.32.4](https://github.com/cevr/effect-oxlint/tree/c3326134ce0151d845ea103aeac08c1461355939/src).
The MIT license and notices are included. We removed an unused runtime helper. Both concurrency checks use the shared
fixed-collection analysis. The retry filter remains advisory. The cause check follows the coverage registry.
Worker errors keep their cause local so RPC payloads retain their original shape.

## Generated code and test checks

Selected rules and helpers come from the same effect-atproto revision. The original sources are
[AI Guard 1.4.8](https://github.com/ai-guard-dev/eslint-plugin-ai-guard/tree/02e34888fe5385c1fd28480cdea4916a27a09bdd/src)
and [Landmines 0.1.0](https://github.com/interfere-inc/landmines/tree/92084b12872103b0f9245c0325ab571df00a574b/packages/landmines/src).
Each vendor directory includes its MIT license. The test-code-in-source check comes from the K-Mistele revision above.

The assertion matcher recognizes Effect test methods, @effect/vitest imports and returned or awaited Vitest browser commands.
For local `Effect.fnUntraced` helpers returned or yielded by Effect tests, the matcher checks the generator
for assertions through nested helpers, scoped effects and yielded `Effect.gen` and `Effect.sync` callbacks.
It distinguishes a helper executed by `Effect.suspend` from a lazy value returned by `Effect.sync` and
checks local bindings before crediting imported assertion aliases.
Tests need an explicit observable outcome even when a failed operation would already fail the test.
The retry check runs independently of timeout review. Timed polling and slow integration probes need individual review.
The assertion audit skips discarded lazy Effect constructors. Constant folding treats throwing arithmetic as unknown.
Assertion identity comparisons preserve whitespace inside string keys.
The retry rule resolves test aliases, shared options and imports of `flakyTest` from `@effect/vitest`.
It checks nested `test` settings in Vite or Vitest configuration.
The local versions use checked indexed access and omit unused vendor types and unrelated rules.

## Production rule ports

Source for the following ports is [effect-atproto 2c4411cc](https://github.com/lloydrichards/effect-atproto/tree/2c4411cc3ccc8d053d5d1d7ff26e1cab14cd165e/tools/oxlint/anti-slop).
The retry checks share local import and mutation analysis. A constant predicate that always continues is an error.
Retry limits without a predicate remain advisory. The single-return helper stays private to the rule.

The SQL transaction rule uses Effect HTTP and SQL bindings, including VFS clients returned by `withoutTransforms()`.
VFS omits the upstream XRPC checks and recognizes requests deferred with the same client’s `afterCommit`.

The ternary depth rule uses the shared expression helpers. VFS fixes the maximum at two levels and reports each chain once.

The eager acquisition rule uses the existing effect-oxlint runtime and VFS import resolution. It skips thunks with statements that could assign a handle during acquisition. Its diagnostic explains the interruption window before finalizer registration.

The child process rule follows the upstream command forms and SIGKILL exemption. It uses VFS import resolution and static option reads, including object spreads, and leaves unknown option objects for review.
