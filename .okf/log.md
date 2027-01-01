# Bundle update log

## 2027-01-01

- Enforce [all five unsafe value checks](decisions/repository-validation.md) across the full lint scope.
- Extend [type safety and test checks](decisions/repository-validation.md) beyond library source and document the remaining audit areas.

## 2026-12-29

- Block [non-null assertions](decisions/repository-validation.md) across the full lint scope.

## 2026-12-28

- Separate [offline JEV qualification](workflows/evidence-and-validation.md) from optional paid PR review.

- Document [progressive lint enforcement](workflows/evidence-and-validation.md) by workspace and area. Protect [validation policy](decisions/repository-validation.md) against regressions across stacked PRs.

## 2026-12-27

- Update the [Code Mode example](architecture/codemode-example.md) to 2.6.7 and document how the guest handles type annotations.

- Qualify [packed consumers](workflows/evidence-and-validation.md) with TypeScript 7.1.2 and 5.9.3. Keep native numeric operations in the [shared diagnostic policy](decisions/repository-validation.md).

- Update the [Code Mode example](architecture/codemode-example.md) and the [memory host check](contracts/memory-adapter-compatibility.md) to Effect 4.2.2.

## 2026-12-12

- Update the [validation policy](decisions/repository-validation.md) and [workflow](workflows/evidence-and-validation.md) for typed lint, library export checks and the production complexity report.

## 2026-12-11

- Distinguish the D1 adapter shipped in persistence 0.12.0 from pending [hosted Cloudflare qualification](decisions/persistence-store-helpers.md).

- Align the [package dependency model](architecture/package-dependency-model.md), [implementation boundaries](profiles/deferred-capabilities.md), and [local NFS caller permissions](profiles/nfs/nfs-read-only-local.md) with the public guides.

## 2026-12-10

- Redraw the [package feature map](architecture/package-feature-map.md) as six detailed views and one connected diagram. Show how Node binds a synchronous volume, how live-image stores supply core, and which prerequisites enable writable NFS.

## 2026-12-07

- Record when [memory directory listings](contracts/memory-adapter-compatibility.md) yield to queued operations during batched reference checks.

- Record [checkpoint behavior](contracts/checkpoint-persistence.md) after SQLite automatically rolls back a transaction and [how the package fixture preserves hard links](contracts/tree-transfer.md) when pruning dependencies.

- Add Chromium and WebKit [qualification](workflows/evidence-and-validation.md) for Playground worker replacement.

- Record how the [Code Mode server](architecture/codemode-example.md) handles an interrupted stdio connection.

- Update the [memory adapter compatibility contract](contracts/memory-adapter-compatibility.md) for Effect 4.2 path filters, admission during glob traversal, glob error propagation, and the structured nonempty-directory failure.

## 2026-11-21

- Refresh NFS and Playground test citations after the suites moved. Record the public listener test organization and the current browser timeout checks.
- Document the paired CI whole-file write workload and its benchmark file hash.
- Link five research concepts to the contracts, examples, or workflows they inform.

## 2026-11-20

- Updated [Package benchmarks](workflows/package-benchmarks.md) for mounted tree and repeated I/O units and paired workload backfill.

## 2026-11-19

- Collect previous and current package benchmark reports in one artifact per runtime, with both revisions measured on the same runner.

- Record package benchmark timing and environment artifacts on main and compare the mounted Effect provider with Node MemoryProvider through the same filesystem API.

## 2026-11-17

- Install core and memory tarballs together in the pinned Node consumer gate and verify candidate resolution and a filesystem rebuild with no redundant writes.

- Require each workspace to declare its test qualification. Derive shared Vitest projects from the validation registry and
  check workspace script and project references.

- Extend the feature map with PostgreSQL, D1, supplied clients, the shared image protocol and keyed live-volume ownership. Align architecture, capability profiles, registry composition and release guidance; mark the Cloudflare RC survey as historical and retain hosted qualification and remote-service work as open.

- Classify FileSystem tree-transfer source entries with `lstat`. Propagate filesystem classification and link-read errors even in skip mode.

- Require supplied clients across live-image store layers. Record PostgreSQL dedicated-client and receive-budget obligations, native client startup errors, borrowed-client lifetimes, per-store D1 drainage and local provider composition. Remove the R2 client option in favor of an injected capability service.

- Enforce R2 image limits during S3 body reads through an optional bounded transport operation.

- Separate SDK-independent R2 store imports from the S3 adapter. Preserve the legacy entrypoint and package dependency policy.

- Drain pending R2 transport requests before store ownership handoff. Document borrowed clients and the recovery policy for writes with uncertain remote completion.

- Reject unused Oxlint disable directives and verify that production, test, tooling, and generated paths participate according to root policy.

- Reject ill-formed Unicode SQL image keys before querying storage, and validate D1 tables against the published v1 declarations so added constraints cannot silently change live-image behavior.

- Expose the scoped NFS listener's termination to serving programs and distinguish typed socket failures from normal shutdown.

- Move broad type and raw-input lint advice to an opt-in audit. Keep the focused widen-then-assert check blocking.

- Add the bounded D1 adapter and explicit STRICT migration. Record primary-only bindings, externally controlled ownership and pending-statement drainage before handoff. Add workerd contracts and a hosted qualification harness, with hosted release qualification still pending.

- Measure NFS cross-client admission and direct core reads during a controlled live-image store delay. Keep the current compound scheduler.

- Add PostgreSQL live-image persistence with explicit migrations, one application-controlled owner, private scoped sessions and a memory-only release guarantee. Reuse adapter contracts and add a real PostgreSQL CI job. Defer writable NFS and D1 implementation.

- Retire core compatibility tokens, symlinks, directory order, and handle grants through committed namespace and handle-release events.

- Qualify a 10,000-file snapshot-delta workload with explicit volume and delta limits. Record the default rejection, one-below-limit checks and process memory cost.

- **Shared Effect diagnostic policy**: Pin tsgo 0.70.0 and derive Oxlint and standalone checks from the compiler preset, retaining narrow preview/synchronous exceptions and preserving separate source and compatibility work.

- Limit reducer accumulator copy lint to direct growing array concatenations and record semantic constraints for array fusion and reflection.

- Consolidate validation under one local/CI sequence, keep Git hooks fast and read-only beyond staged formatting, and place
  tests and fixtures with their owning tooling. Remove superseded launchers and reuse existing consumer contracts.

- Record the NFS unused-export pilot. The test-inclusive report confirms two orphan declarations and distinguishes private exports with test consumers. Keep detection report-only.

- Record Effect-aligned repository validation: complete workspace and export classification, public documentation and
  type contracts, checked lint tooling, dependency direction, generated ownership, and selected packed-consumer compilers.

- Record [static analysis policy research](research/static-analysis-policy.md): effective diagnostic disagreement,
  boundary-safe rule design, semantic limits, proposed rollout criteria and nine implementation issues. Keep proposals
  separate from accepted validation policy.

- Resolve Effect tag-handler and construction rules against imported bindings. Native rules own direct catch-tag
  dispatch. Custom rules advise on caught reasons and report a single diagnostic for a chained tag dispatch.

## 2026-11-16

- Align system and adapter profiles with the preview engine, Node bindings, and qualified NFS exports. Restore missing evidence references and add omitted contracts and decisions to their indexes.

- Consolidate CI build order and runtime targets in the validation workflow. Link release readiness and the validation ledger to it.

- Add the package overview to the README and the detailed feature map to the bundle. The vertical map distinguishes Effect capabilities, community packages, consumers, and adapter requirements. Update the dependency model for the preview engine and Node adapter.

- Document how core, memory, Node and LiveVolume use the pinned Effect preview.

## 2026-11-12

- Record why Effect 4.1.4's derived glob cannot replace the local implementation: it suppresses `BadResource` and unexpected `Unknown` readLink failures. Retain the adapter's error propagation and decorated traversal as replacement conditions.

## 2026-11-11

- Move to Effect 4.1: `Crypto` is split into `Digest` and `SecureRandom`, so identity, epoch and secret draws name `SecureRandom` and hashing names `Digest`. Restrict peers to the 4.1 patch line, supply `readDirectoryEntries` to `FileSystem.make` while keeping the portable glob, and requalify the host adapter on 4.1.4.

## 2026-11-09

- Qualify Effect's compatible 4.0 patch line, add memory and decorated `lstat`, and record finalizer failure promotion: cleanup defects retain original failures as defects rather than typed errors.

## 2026-10-22

- Compile both editable workbench sources as roots so switching to CommonJS require cannot execute stale helper output. Qualify helper diagnostics outside the static import graph and keep executable evidence links inside the app.

- Rename the private app to TypeScript workbench and remove the retired comparison server, manual protocol and tests. Migrate routing-removal and injected unmount-failure proof to the current mounted workspace.

- Review workbench command ownership. Preserve state after HTTP interruption, reject stale Stop during Restore, serialize inspection with replacement and close worker/command scopes on owner shutdown. Qualify repeated save-point isolation across interrupted requests.

- Replace the local comparison UI with the TypeScript workbench using Atom and Effect HTTP/Node-worker RPC. Qualify mounted Node declarations, separate Compile/Run, save-point restoration, stale commands, output bounds and worker termination recovery.

- Review Build two futures correctness. Reject stale combined builds, identify stale diagnostics, propagate denied inspection reads, retain successful captures, and release session event streams. Prove routing removal with a sibling mount and reject output when unmount reports failure.

- Add the private Build two futures consumer. Qualify default-host TypeScript rebuilds, caller-controlled emission and worker execution on Node 26.11.1 macOS arm64; retain descriptor-registry proof in the owning mounted lifetime suite.

- Settle the stage 2 contract completion decisions Q44–Q54, including public constructors/layers, nested options, restoration allocation and caller-bound failure semantics. Close local policy review while retaining pinned-source qualification and upstream acceptance gates; align the staged plan with approved Clock initialization.

- Assemble the stage 2 Effect filesystem contract draft from the agreed decisions. Define owner-only opaque capture, atomic arbitrary-order restoration records, caller-bound adapters and typed failures; distinguish proposed declarations and compatibility changes from current implementation and upstream acceptance.

- Invert local capability contract ownership into the existing engine file. Preserve explicit public declaration types and registered reference identity, close the byte-path type cycle, and audit both type and runtime dependencies. Add compile-only compatibility against the previous public shapes.

- Record the agreed staged replacement of community core with Effect VirtualFileSystem and MemoryFileSystem. Include callers, supported capture/restore and checked sync binding; retain compatible snapshot formats downstream, defer live storage/watch/NFS, and limit the first refactor to contract ownership.

- Complete Node handle argument normalization, reject sparse vector slots before I/O and preserve copyfile error context.

- Add the direct Node provider package and core-owned synchronous binding. Record independent Node cursor semantics, scoped ownership, readonly and text-path limits; retain mounted fs, descriptor and loader qualification under #311.

- Preserve signed-64-bit positioned-read offsets without moving the cursor, and propagate invalid borrowed-caller failures from glob while retaining missing/non-directory behavior. Propagate denied link probes without enabling globstar descent.

- Return the written reference from whole-file writes and use it for copy ownership. Preserve replacement files, empty symlink targets and directory modes after acquisition failure. Capture synchronous digest-provider throws before classifying pre-write rejection.

- Distinguish proven pre-write rejection from uncertain storage commits. Preserve digest failure Causes without publishing the candidate or disabling the volume; retain conservative shutdown for ambiguous writes and failed cleanup.

- Qualify mounted Node fs, descriptors, streams and CJS/ESM loading on the pinned runtime. Record caller-owned teardown ordering, actual fixture registration-removal checks across all lifetime outcomes, mutation proof for missing closes/unmount, and runtime limits; keep direct and mounted suites separate.

## 2026-10-21

- Add an opt-in sync execution policy to constructor-owned memory volumes. Preserve cooperative scheduling, keep policy out of formats, reject live backends, and document reentry, held-through-drain ownership release, watch teardown and immutable capture. Distinguish engine guarantees from arbitrary Effects and native Node qualification.

- Retain the final collection measurement data beside its evidence summary. Replace temporary port-plan sources with durable ownership and issue contracts, distinguish published 4.0.5 preparation from unreleased upstream substitutions, and preserve the historical host baseline.

- Consolidate filesystem mechanics in one private engine shared by community and minimal construction. Keep path/error helpers, private test hooks and FIFO coordination in that file. Remove internal forwarding modules, import the engine directly, and consolidate resolver, ownership and state regressions into its tests without dropping their assertions. Keep watch hubs and feature assembly outside, preserve public defaults and coordinated installation, and record the six-module runtime allowlist and each dependency’s upstream disposition. Distinguish local runtime isolation from upstream API readiness and defer synchronous execution to #302.

- Separate basic filesystem copy from public TreeTransfer. Record the copy-only runtime import audit, retained byte/link/metadata behavior, partial overwrite progress and identity-guarded cleanup with both failure values preserved.

- Consolidate #305 into the persistent-state decision and focused collection evidence. Record private inode identity, transient ownership, explicit directory order and accepted CPU/heap costs. Remove superseded research, intermediate measurements and scratchpad experiments; retain final raw VFS trials.

- Review #273 with three independent slices. Resolve abstraction ownership and hidden transfer/identity dependencies, add installed-to-target API obligations and a method profile, and link PR-sized tasks #303–#311 with existing sync/release issues. Keep initial upstream watch unsupported pending acceptance and distinguish the newer Node proposal from earlier withdrawn experiments.

- Correct #273 against verified Effect `v4/next-minor`: reuse existing Glob and portable FileSystem globbing, add typed directory-entry migration, and replace removed Crypto service requirements with the existing crypto families. Preserve bounded search and synchronous MAC limitations.

- Propose staged Effect dependency and minimal filesystem PRs for #273. Separate shared behaviour from native Node VFS integration, record namespace ownership and synchronous execution gates, and preserve existing community contracts.

## 2026-10-20

- Qualify Code Mode storage in binary byte units, bound retained UTF-8 failure diagnostics separately from interpreter output, and verify cancellation over real MCP stdio. Keep runtime comparison and startup measurement open in #30.

- Record the private OpenCode Code Mode MCP prototype: fresh rooted overlays per execution, four guest filesystem tools, retained snapshots and change summaries, unchanged-base inspection, and application-owned execution and retention limits. Keep interpreter and transport dependencies outside core. Record failure and timeout capture, external interruption discard, and independent inspection in `architecture/codemode-example`; correct the landscape’s stale confinement description. Preserve runtime alternatives in issue #30 and remote-workspace implications in #153 instead of repository research dumps.

## 2026-10-17

- Qualify root acquisition and confined transfer cleanup. Capture FileSystem root-file ownership before writing and caller roots before metadata, defer cancellation until root acquisition completes, and finish allowed dangling symlink roots without following their targets for identity. Clarify that fidelity requirements retain existing-directory merge modes.

- Add opt-in transfer fidelity requirements checked before destination changes or source consumption. Reuse capability fields and enabled options, distinguish minimum precision and link guarantees, and retain the source-metadata and Caller-authority boundaries. Fix dropped symlink modes and access-only timestamps exposed by preservation tests.

- Qualify live transfer cleanup under interruption, timeout, root replacement, and removal failure. Restore overwrite directory modes from children to parents so an unsearchable root cannot leave descendants at temporary permissions. Record that an interruption during successful uninterruptible finalization leaves the complete tree in place.

- Add a bounded overlay/fromSnapshot comparison for handle and alias identity, namespace replacement and recreation, rejected mutations, quota-limited writes, metadata and watch traces. Reuse the snapshot observer and link fixture; keep runtime revision identity and broader parity gaps explicit. No production mismatch was exposed.

- Qualify cross-parent hard-linked symbolic links through captured and encoded snapshots, sibling overlays, and exact caller/volume transfers. Record per-alias relative resolution and retained reference lifetime separately from the FileSystem sink's counted retargeting. The added cases required no production behavior change.

## 2026-10-16

- Reframe Node comparison follow-ups as Effect-first link qualification, required transfer fidelity, destination cleanup, and overlay parity. Withdraw the optional Node adapter direction; retain the experiment as supporting evidence.

- Consolidate Node 26.12 composition and snapshot bridge research into draft concepts. Record verified identity differences, interruption cleanup, metadata omissions, and hard-linked symlink semantic loss. Link bounded follow-up issues without changing accepted package or core contracts.

## 2026-10-05

- Extend dual calls to fixed-argument caller mutations and file-handle `pwrite` and `seek`. Keep the receiver bound, the first explicit argument as data, and unary and optional-argument methods unchanged.

- Extend the dual-call convention to snapshot constructors and layers, delta operations, entry construction, durability comparison, memory bindings and transfer sources/sinks, and S3 adapter construction. Record position-sensitive dispatch for snapshot diffs and matching re-export overloads.

- Record data-first and data-last calls for selected core and memory functions in `decisions/core/schema-data-and-capability-interfaces`. Preserve bound capability methods, typed failures, scoped watch collection, and decorator state per execution.

- Add `workflows/package-benchmarks` for package-owned Vitest measurements, typed Effect configuration, scoped fixtures, independent source comparisons, and correctness-only CI smoke coverage. Keep generated timings and issue-specific measurements outside the bundle.

- Updated `decisions/core/confined-caller-authority` with uncached draft-aware authorization and path-walk lookup, bounded ancestry traversal yields, package-owned benchmarks, and repeatable comparison controls. Keep issue-specific measurements in the PR discussion.

- Replace completed persistent-tree rebuild sequencing with the current immutable-state and commit-provider decision. Remove superseded adapter research, repair its contract links, and keep unresolved overlay research as drafts. Correct overlay sharing and checkpoint validate-once claims against current source. Remove issue-only columns from capability ledgers; preserve protocol evidence and original decision sources.

## 2026-10-04

- **Rooted demo consumers**: Agent tools expose a project subtree through rooted callers while retaining a separate base reader. The overlay demo contrasts sibling caller views with shared contents and rebases caller watch paths. The scratchpad borrows a rooted caller for Effect FileSystem operations after root rename.

- **Confined callers (#28)**: Implement identity-rooted lookup and direct handles, retain imported boundaries across conversions, select watch aliases at publication, and borrow callers in FileSystem bindings. Guard recursive removal by expected identity and make temporary cleanup respect authority. Record the authority rationale beside the implemented contract.

- **Application-owned tracing**: Package operations use `Effect.fnUntraced` and do not create their own Effect or Stream spans. Applications choose their tracing boundaries.

- **Shared live-volume registry**: Add `LiveVolume.makeRegistry` with independent scoped borrowing, fresh per-entry store ownership, optional idle reuse, native capacity failures, and shutdown before storage release. Keep inode accounting unchanged and record canonical-key and owner-scope requirements without retaining experimental timing artifacts.

- **Failure and resource qualification (#277)**: Add fixed-seed identity and rejected-mutation sequences, scoped watcher cleanup under admission pressure, and adapter cleanup across success, failure, and interruption. Record the lasting invariant coverage and its qualification limits; keep the probe execution record in the pull request.

- **Workload qualification (#276)**: Add reproducible fresh-process measurements and a bounded 1,000-file quota example. Record large-file buffer costs, default delta identity-budget rejection, controlled admission and slow-watch recovery. Apply persistent ordered directory entries to reduce wide-directory copying, with before/after evidence and namespace isolation regression coverage; retain current capacity defaults and dense file storage.

- **Filesystem faults and spies (#243)**: Add `FileSystemTesting` in memory with execution-time handlers, success-to-delegate behavior, rebuilt derived helpers, and factory state per service build. Define stream/sink acquisition, unchanged file handles, shared counters, and cleanup boundaries without claiming partial-write or crash simulation.

- **Shared host filesystem contract (#245)**: Run the layer-based suite against memory and the Effect Node adapter under an explicit Node process. Preserve strict memory guarantees and assert documented host differences separately. Add observable handle closure and interrupted temporary-resource cleanup, and name Node 24.21.0 / Ubuntu 24.04 as the first host qualification target.

## 2026-10-02

- **Release knowledge cleanup**: Rename NFS operation reports and search maintenance guidance by concept. Correct the NFS reports to reflect guarded public writable exports. Remove the root documentation scratch directory, including historical benchmarks and completed planning notes. Ground retained search knowledge in current code and tests; remove measurement claims that depended on deleted artifacts.

- **Snapshot delta merge (#174)**: Core merges two deltas from one base path by path, taking undisputed changes, combining metadata with content, merging hard links per node and returning conflicts and resolutions as data. The decision records the thirteen grilled choices, the delta contract records the rules, and the deferred-capabilities profile and delta research now hold only rebase and text-level merge open.

- **Repeated transfer paths**: All sinks reject repeated incoming paths as `InvalidEntry`, independently of overwrite and unsupported-entry skip policies. The contract distinguishes stream validity from destination conflicts.

- **Transfer engine (#242)**: Memory shares live source ordering, budgets, placement, sink lifecycle, deferred directory completion, and reporting. Adapters retain their existing errors and cleanup identity checks. Core snapshot traversal remains independent, and the same FileSystem behaviors run against Node and memory.

- **Fixture-backed memory layers (#244)**: The memory adapter provides `layerFromFixture` with existing volume and caller options, typed construction failures, explicit `/tmp`, and normal Effect layer sharing.

- **Pattern tagged union (#257)**: Snapshot content patterns use `Pattern.cases.Literal` and `Pattern.cases.Regex`. Scanner dispatch uses exhaustive `Pattern.match` so literal escaping follows the current discriminants.

- **Content search regression strength (#257)**: Late invalid/binary tails beyond the classification checkpoint and copies of returned byte views now have mutation-proven guards. Retained evidence distinguishes these targeted checks from a complete test mutation audit.

- **Snapshot content search (#257)**: Core Search implements all three content modes with paired Streams and collectors, whole-file strict classification, exact UTF-8 ranges, bounded excerpts and completed-file counts. The snapshot contract records text and accounting rules. Focused tests prove borrowing, interruption and observation neutrality; retained recipe comparisons support avoided copies while recording slower elapsed times.

- **Snapshot filename search (#256)**: Core Search implements Unicode glob Streams and bounded reports over immutable namespace state. The filename contract records aliases, pruning, typed stops, preparation accounting and compiler presets. Public guarded tests cover payload and observation neutrality; a separate benchmark retains the no-copy versus CPU-cost comparison. Content search remains pending.

- **Memory glob ownership (#255)**: `glob.ts` owns compilation, collected traversal, exclusions, errors and sorting; recursive listings retain a private walk. Named path-target options preserve base selection and final-symlink behavior. Adapter compatibility contracts remain unchanged.

- **Snapshot search reproduction (#258)**: The retained benchmark instructions now include dependency installation and core/memory builds before public-API execution and type checking. Package export sources ground the prerequisite; the historical measurements remain unchanged.

## 2026-10-01

- **Snapshot search design (#173)**: The accepted decision fixes snapshot authority, Unicode string globs, explicit native regex with application opt-in, paired Streams and collectors, and finite defaults. Source findings and the reproducible recipe benchmark support it. Delivery is split into adapter compatibility cleanup (#255), snapshot glob (#256), and content search (#257). The implementation workflow records shared contracts, ownership and release checks. Stale scratchpad proposals are removed; no production search API is claimed.

- **Caller-bound MCP example (#175)**: An independent private app serves bounded UTF-8 filesystem tools over Effect MCP stdio, with immediate mutations in a disposable overlay and a separate original-snapshot reader. The system boundaries record that toolkit and transport policy remain application-owned; the agent filesystem research distinguishes the implemented example from remaining package, paging, and search work.

- **Resolution and token ownership (#241)**: Core moves draft-aware target and entry resolution into one module with tagged modes and results. A WeakMap-backed registry owns token validity and handle lifecycle, including cleanup before a late acquisition publication. Named-object restrictions remain operation policies, and engine callbacks retain ownership of inode counts, reclamation and commits. The volume/caller/handle model and explicit-close decision record the boundaries.

- **Required commit providers (#237, stage two)**: Memory and durable providers share one candidate commit interface and defined shutdown. Encoding and storage no longer communicate through a prepared slot. Healthy changed cleanup candidates commit even when admission is full; failed cleanup releases locally and stops access, and later cleanup never retries storage. The close, mutation, and persistent-tree concepts record the behavior and preserve interruption boundaries.

- **Durable volume limits (#237)**: Effective limits and stored capacity conversion have one core owner. Durable opens use their requested pending-operation and watch-event settings, while version 1 images retain capacity only. Compatibility compares effective defaults and explicit identity. Empty images encode a state value directly. The capacity contract records these rules.

## 2026-09-28

- **Draft state service**: Core replaces the private `Draft` class with a transition-local `Context.Service` whose operations return Effects. Pending inode edits remain private to one change, and lookups read the provided draft service during a change. The persistent-tree decision records this implementation while its commit and rollback contract stays unchanged.

## 2026-09-26

- **Required Crypto for volume construction**: Core volume constructors and the memory filesystem layer now require `Crypto.Crypto`. Identity, incarnation, epoch, and reference-key secret use its secure bytes. The reference-key, public API, test-layer, durability, and persistent-tree decisions are updated to remove the optional Crypto and global Web Crypto claims.

- **Reference keys (#201)**: Core gains a public `ReferenceKey` schema of the volume identity, an epoch and a tag, 16 bytes each carried as base64, and the inode number as a decimal string; the tag is HMAC-SHA-256 over the other three under a per-volume secret drawn from `globalThis.crypto.getRandomValues` rather than a seedable `Random`, computed in core without `Crypto`, so a key cannot be forged from another, with `volume.referenceKey` and `volume.resolveReferenceKey` as coordinated reads on the volume rather than the caller, since inode numbers are guessable and a caller-level resolve would skip search permission. Every construction draws a new epoch after its incarnation, overlays included, and only a live reopen resumes the epoch and secret the live image's runtime block now stores, so a key survives a restart and never resolves in a restore, fixture or overlay under the same identity. Another identity or epoch fails `ForeignReference`, a gone object `StaleReference`, a malformed key or forged tag `InvalidReference`. NFS filehandles become version 2, `version | identity | epoch | ino | tag` in 57 bytes, so a client cannot reach an object below a directory it may not search by editing an inode number; the registry, its serial, the full-registry sweep, the PUTFH `stat` probe and `NfsServerLimits.maxFilehandles` go. Over a volume surviving at least a process crash `fh_expire_type` is `FH4_PERSISTENT`, handles resolve after a restart and a foreign handle is `STALE`; memory volumes send `FH4_VOLATILE_ANY | FH4_NOEXPIRE_WITH_OPEN` and answer `FHEXPIRED` after a restart. PUTFH on a busy volume answers `DELAY`, any other code within PUTFH's RFC 8881 error list or `SERVERFAULT`, and GETFH on a removed object answers `STALE` instead of returning its old handle; the export takes its capacity from its volume. Two opens of one live image share its keys, which is documented rather than detected. Stored live images must be regenerated. A new decision file records the decisions; the object references contract, the snapshot-local identity, rebuild, durability, reference-mutation, NFS profile ladder, error mapping and writable scope decisions, both NFS profiles and the three NFS ledgers are updated.

- **One tree schema, Draft C: streaming codecs and their consumers (#185)**: A snapshot is newline-delimited JSON, a header line `{"format":"effect-vfs","version":1}` and then one line per node in inode order, and the live image keeps its runtime block on the first line and stays one document for its store. A codec-owned reader splits bytes into lines, copies a line that spans chunks into one buffer that doubles as it fills before decoding it with a fatal UTF-8 decoder, requires a final newline and refuses carriage returns, empty lines and a byte-order mark, since `Stream.decodeText` is not fatal and `Stream.splitLines` is unbounded. Every line is checked as it ends against the node rules and one budget meter, the budget gaining `lineBytes` and `DecodeLimits` an optional `maxLineBytes` that defaults to `maxEncodedBytes`, so the hostile-input promise is now rejection before more than one line is allocated, and a line is refused at the byte where it first crosses its own bound or the input's, so the field named does not depend on chunking; the rules spanning nodes run after the last line. `encodeSnapshotStream` and `decodeSnapshotSink` join `encodeSnapshot` and `decodeSnapshot`, and `encodeSnapshot(snapshot, limits)` runs the same meter, which lets `CheckpointStore.save` encode under its limits and decode nothing. Core's new `snapshotEntries` streams a snapshot's tree as fixture entries from its value, resolving its root as the restored volume would, which a differential test pins, and `TreeTransfer.fromSnapshot` walks it instead of restoring a volume, charging the budget it shares with `fromCaller` entry by entry. Deltas stay one document and live delta commits are deferred. An unused base64 codec was removed. On 50,000 files, against the delta draft: decode 242 to 200 ms, encode 205 to 207 ms, peak resident memory decoding 315 to 213 MB collected and 203 MB streamed. Serialisation is 3,374 lines and the engine 3,776; the 1,200-line target and a one-record memory bound are not met. The strict decoding, JSON snapshot and rebuild decisions and the snapshots, checkpoint and tree transfer contracts are updated.

- **One tree schema, Draft B: Merkle identity, change-event deltas and one budget (#185)**: A snapshot's identity is now a Merkle tree: each node's digest covers its kind, uid, gid, mode, timestamps and payload, a directory's also covers its entries' names and child digests in name-byte order, and the identity covers the root's digest and the hard-link groups as sorted path lists, so a hard link is hashed once and trees differing only in which names share a node differ. It keeps the name `effect-vfs-semantic-sha256-v1`, both goldens are regenerated, and the delta contract records this as the one bump made without a new identifier, inside the 0.6.0 major. A delta is `{ format: "effect-vfs-delta", version: 1, base, target, changes }` in the existing `Added | Removed | Updated` vocabulary, each change carrying only the node it leaves, with a payload only where it changes and a link to the group's first path for a joining hard link; the `WireDocument` and `WireStoredMetadata` twins go, and no source file says `trusted` any more. Diffing skips subtrees whose digests agree, and applying and inspecting fold the changes over the base value, check each against the base (a change it does not bear out fails at `changes.<index>`, and only a missed target identity at `changes`), hold the target to `maxTargetRecords` and `maxEntries` as a diff does, and digest only what they rewrote to check the target. The largest inode, a node's payload, the entry order and the path join have one copy each, in `volumeState.ts` and `path.ts`. `DecodeLimits` and `SnapshotDeltaLimits` decode into one internal budget; `maxOutputRecords` and `maxInheritedRecords` now bound the applied target, and `maxLineBytes` waits for the NDJSON draft. On a 50,000-file tree a one-file edit went from 50,502 records and 9.5 MB to one change of 491 bytes; diff from 325 to 198 ms, inspect from 503 to 100 ms, apply from 494 to 99 ms, decode from 224 to 0.08 ms, at about 2 µs of identity walk per node. The delta contract, the portable delta decision, the rebuild decision and the overlay research are updated.

- **One tree schema, Draft A: the value and one validator (#185)**: A `Snapshot` is now the frozen volume value in a private field, so `volume.snapshot` and an overlay's capture copy nothing, and `fromSnapshot` and `makeOverlay` start from that value, keeping only what a name reaches; the memoised `baseStates` table and every inode's `lineage` go, since an overlay keeps its base's inode numbers and never reuses one. An internal `Tree` schema, `{ format: "effect-vfs", version: 1, nodes }` with nodes in inode order, directories naming their parent and name, files and links listing their links, and content as `Inline` bytes with a reserved `Ref` tag, is the snapshot's wire shape; the old record layout stops decoding under the same literal, with no second decoder. One graph check replaces the hand-written validator, the `WireDocument` twin and the `trusted` flag; graph failures name the node by issue path while shape failures keep `field: "document"`, and budgets are counted from base64 lengths after the shape decodes and before the graph check, so no name or target is decoded before they accept the tree. One name rule, `isNameBytes` in `path.ts`, serves the tree and the delta, and the live runtime block reuses the `VolumeIdentity` schema. The live image is the same tree with node revisions plus a runtime block, so the engine's live capture and its inline live restore go; a fixture folds into an assembled value, and every restored or reopened volume lists each directory in name-byte order, so `fromSnapshot(s)` and `fromSnapshot(decodeSnapshot(encodeSnapshot(s)))` list alike. The delta keeps its identity and both golden digests and now reads the snapshot value directly; its own wire twin stays for Draft B. Restores keep inode numbers, pinned up to 2^52 and at the last inode a tree may hold. The engine went from 4,319 to 3,794 lines. The rebuild decision's serialisation half, the strict version 1 decoding, snapshot identity, JSON snapshot and two overlay decisions, and the snapshots and fixtures contract are updated.

- **Recursive tree operations (#205)**: `Caller` gains `walk(directory, options?)`, a `Stream` of `WalkEntry` (path relative to the root, name, reference, listing directory, kind, depth), pre-order by default or post-order, each directory's names in byte order; every directory is one observation under one permit, the children's kinds come from the same read, and nothing is written, so a walk holds no handle and refreshes no access time. Each directory below the root is reached by name, with search permission on every directory above it, so a directory that vanished or was renamed out after its listing is skipped. Links are reported, never followed, and optional `maxDepth`, `maxEntries` and `maxBytes` fail `LimitExceeded` after the earlier entries are handed on, a post-order walk judging depth before it reads a directory. `mkdir(path, { recursive: true })` creates the missing directories inside one transition through `lookup`, walking dots, following links on the way, creating only names the caller wrote, so a failure creates nothing, and reports the change to the parent of the directory the path ends on. `remove(entry, { recursive, force })` empties a directory over a post-order walk, one change per entry removed by name while the name still holds the object the walk listed, so a subtree renamed out of the target, the target renamed away and a replacement under a listed name are left alone, stops at the first failure naming the entry, refuses an unreadable directory with entries without changing permissions, and forgives only the target itself going missing; a trailing slash on a path to a file now fails `NotDirectory`. Memory's recursive `makeDirectory`, `readDirectory`, `glob` and `remove` run on the core verbs, which fixes `force` reporting success over a partial tree, and `TreeTransfer.fromCaller` reaches entries by path instead of holding every directory handle; recursive listings no longer refresh directory access times. On a 10,010-entry tree a recursive `readDirectory` went from 10,232 shared and 222 exclusive permit holds with 111 handles to 111 shared holds, none exclusive, and no handle, and from about 70 ms to 31 ms. A new decision file records the decisions, and the mutation and observation, memory adapter and tree transfer contracts are amended.

- **Scoped watch (#206)**: `Volume.watch` becomes a function taking `{ scope?, recursive? }`, where `scope` is an `ObjectReference` checked at registration (`InvalidReference`, `ForeignReference`, `StaleReference`) and `recursive` defaults to `true`; `watch()` is the volume-wide watch it was. Each event carries its entry's directory and the object it names, and each subscriber's selection tests it against the installed tree's parent chain before it counts toward the queue, so an out-of-scope flood cannot overflow a scoped subscriber and renames of the scope or its ancestors keep it. Moves across the boundary arrive as `Remove` or `Create`, a rename of the scope itself as both, `Rescan` names the scope's current path, and the stream ends after `Remove` for the scope once its last name is gone, synthesized when a rename replaced it. Memory's `watch` resolves its path to a reference and drops its byte filter, which fixes the silent ancestor rename; a watched file still reports only its watched name, a watch ends once its object is removed, and a registration is kept only when the path still names its object once the watch is active. The review made the scope's final `Remove` immune to the overflow marker. A new decision file records the seven decisions, and the watch overflow decision, the mutation and observation contract and the memory adapter contract are amended.

- **Relatime reads (#200)**: `readFile`, `readDirectory` and handle `pread` refresh an access time only when it is not newer than the modification or status-change time, or is at least 24 hours old (`RELATIME_INTERVAL_NS`), as Linux relatime does. Each observes under one permit and runs again as a change only when the time is due, repeating every check and the rule; codes and check order are unchanged. A cursor `read` stays a change and applies the same rule. A change that leaves the volume's value unchanged no longer prepares or offers a commit. On the same machine, 8 readers for 2 s: a live volume with 200 files went from about 110 to about 143k reads a second, and 1,000 files from 23 to about 141k; in memory with a writer, 110k to 113k-120k. The memory `TreeTransfer` access-time pin flipped, and the `LiveCommit` rejected-read comment is corrected. An access time already equal to the current time is never refreshed, so reads at a frozen clock commit nothing. A new decision file records the six decisions, and the permissions, revisions and tree transfer contracts, the tree transfer decision and the live durable volume research are updated.

- **Atomic setattr (#209)**: `Caller` gains `setattr(target, { size?, mode?, owner?, times?, expected? })`, one change with one draft, one revision, one clock reading and one `Update`. Its checks run in a fixed order, first failure winning: every attribute validates before the target resolves and names itself in `field` (non-object attributes fail typed too), then the lookup, then a size on a non-file, then ownership (`NotPermitted`) for mode, owner and explicit times, then write permission (`AccessDenied`) for size and both-now times, then the size limits. It applies size, owner, mode, times, the POSIX composition of chown then chmod, so a requested mode keeps the setuid and setgid bits that an owner change would clear; the published `SetattrOptions` schema bounds the size as the verb does. An empty `setattr` checks and changes nothing, as Linux `notify_change` does. `chmod`, `chown`, `utimes` and `truncate` are one-field calls of the same body; `truncate` now rejects a negative length before the lookup. NFS SETATTR makes one `setattr` call and its `attrsset` is all or nothing; before the call it clears setuid, and setgid with group execute, from a mode sent with an owner change on a non-directory, as Linux knfsd `nfsd_sanitize_attrs` does, so `04755` with a new owner still ends at `0755`; an owner or group equal to the current one is dropped first as no change, as knfsd's `chown_ok`, `chgrp_ok` and `nfsd_sanitize_attrs` treat it, so an owner may re-send a group it is not a member of and an unchanged owner clears no set-ID bit, while core keeps POSIX chown and still refuses that group. That observation's revision goes to core as `expected: { revision }`, checked inside the change and failing `StaleReference` naming `expected` when another change landed first, so a racing chown can no longer leave setuid behind; SETATTR re-observes up to three times, then answers `DELAY`. The unscoped open is declined: NFS forks each open's scope from its handler scope instead of making and closing its own, and an export test pins that a closed open leaves no finalizer in that scope. Every check-order step has a setattr row in the operation-family table, and a truncate row joins it. A new decision file records the decisions, and the permissions and revisions contracts, the reference-mutations and public API decisions, the writable export scope and the NFS operations ledger are updated.

## 2026-09-25

- **Layer-based test volume (#183)**: Core gains a public `@effect-vfs/core/Testing` subpath of plain Effect helpers with no test-runner dependency: `layer` for a fresh volume and root caller, `callerAs` for another identity on the volume in context, and `collectChanges` for watch collection. Core, memory and NFS tests take their volume and caller from a per-test `Testing.layer`, because `it.layer` shares one volume across a describe block. `TestEffect.ts` is deleted, so only the snapshot-delta suites and the tracing test that runs delta operations provide Crypto, and no test imports `internal/bytePath`. The two custom clocks became local helpers. Memory lost its six `it.layer(Layer.empty)` wrappers and shares one `snapshotEntries`. NFS has one harness and one lease-options constant in place of its inline options blocks and local factories. Constructors stay by hand where they are the subject, and persistence needed no change. A new decision file records the six decisions, and the testing guide gains a section on the module.

- **Persistence store helpers (#182)**: The R2 and SQLite live-image stores share one internal module for their failure constructors and SHA-256 digest, and each holds its ownership claim (generation, availability, and the R2 ETag) in one `Ref` instead of `let` variables; the service shape, commit outcomes, and shutdown order are unchanged. Every persistence failure names its entry point as its operation: `CheckpointError` reports `CheckpointStore.save`, `.load` or `.migrate`, the store's `VfsError`s (snapshot codec failures included) report `CheckpointStore.make`, `.save` or `.load`, and the live stores report `.layer`, `.loadOrCreate` or, for R2's transport, `.fromS3`. The stale `ImageError` doc is fixed. A successful commit keeps the availability flag, so it cannot unfreeze a store another commit froze. The persistence suites lost their dead `Crypto` layers, share one layer per suite with a fresh database where a test alters the table, and drive both restart workers through `ChildProcessSpawner`, and the checkpoint restart test checks the worker's exit code. Sharing the checkpoint database exposed that the Bun SQLite driver drops a leading U+FEFF from bound names, so `"\ufeffrun"` aliases `"run"`; the literal-names test keeps its own database and the aliasing is tracked in #218. Validate-once moved to #185, so `save` still encodes and then decodes. A new decision file records the five decisions.

- **Permission mode and typed mode (#208)**: `Metadata.mode` stays permission bits capped at `0o7777`. Core exports `S_IFMT`, `S_IFREG`, `S_IFDIR`, `S_IFLNK` and `Metadata.typedMode`, which the memory adapter now uses for its `st_mode` instead of composing the bits by hand. The permissions contract states the mode rule, `chmod` input per layer (core rejects above `0o7777`, memory masks, NFS answers `INVAL`), and `dev` and `rdev` of 0 by contract; the persistent tree rebuild notes that the tree schema stores permission bits only. A new decision file records the five decisions and amends the public API decision, whose decision 10 had declined file-type bits for 0.6.0. The memory adapter's `stat` type comes from a table keyed by every kind, as `typedMode` does, so a new kind fails to compile in both.

- **NotPermitted beside AccessDenied (#207)**: Core's code union gains `NotPermitted` (EPERM) for ownership and privilege denials, meaning non-owner chmod and chown, explicit utimes by a non-owner, sticky-directory removal, and an unprivileged create with an explicit owner. `AccessDenied` (EACCES) keeps every mode-bit check. chmod and chown failures now name the path. NFS maps the new code to `PERM` only for CREATE, OPEN, and SETATTR, whose RFC 8881 Section 15.2 lists include it, and to `ACCESS` elsewhere, so a non-owner chmod, owner, or explicit-times SETATTR and an OPEN create naming another owner answer `PERM` while a sticky REMOVE or RENAME stays `ACCESS`; the SETATTR owner special case is gone. Memory maps it to `PermissionDenied` with an EPERM description. The public API decision carries the amendment, and the NFS error-mapping and writable owner-string decisions, both NFS ledgers, and the permissions contract are updated; the error-mapping decision's core-errors source now points at `VfsError.ts`.

- **Public API on targets, services, and one error family (#186)**: The 21 decisions grilled on the issue are recorded as a stable decision; `Caller` addresses every verb by a `Target` or an `Entry`, `Volume` and `Caller` are services with layers, one `VfsError` replaces the five error classes, constructors need no `Crypto`, and per-concept subpaths own the schemas. The paths-and-namespace contract's provisional codes are resolved with Linux check order and trailing-slash rules verified in a container; the explicit-API, schema-data, reference-mutations, and volume-durability decisions carry the amending links; the rebuild decision's step 8 records the release as one breaking 0.6.0. Delivered across five stacked drafts (#210 to #214).

- **Persistent tree rebuild, steps 5 and 6 (#184)**: The engine now keeps the volume as one immutable value: a persistent inode table keyed by inode number, file open counts, the next inode, the revision, and usage. Every mutation builds a draft and installs it in one place, so a durable candidate is just the next value and a rejected or interrupted change discards its draft. Inodes carry their own names, so watch paths and `realPath` walk parents without scanning siblings. Staging is a decorator over the finished draft and the staged-state module is an outcome classifier; an overlay starts from a base value restored once and kept on the snapshot, and folds it against the current value. Observations take one permit and changes take all. Effect's `HashMap` missed the performance gate, so the table is a hand-rolled 32-way vector trie; durable mutation cost no longer grows with the tree. The rebuild decision is stable for the engine half, and the overlay content-sharing, reference-mutation and watch-overflow decisions and the mutation contract describe the new coordination and sharing. Two stacked drafts, #202 and #203, each proven by a differential harness of 16,041 scenarios that differs from the old engine only in revision values.

- **Watch hub rebuild (#181)**: The watch hub no longer tracks its overflow marker by identity; the publisher resets a subscriber's overflow once its queue drains, and a new test pins that changes after the marker are dropped until it is taken. `Volume.watch` deliberately stays an effect, recorded in the watch event overflow decision, because only the effect form guarantees registration before the caller writes. The two `WeakMap` test hooks became one internal `Context.Reference`. Computing watch paths at the mutation site is deferred to #184. Two concepts cited a stale hub path and were repaired.

- **Operation families merged (#179)**: Path-addressed and reference-addressed verbs in core now resolve to one entry or node and share one mutation body per verb, across three stacked draft pull requests (#194, #195, #196). The two families still validate separately. The paths and namespace contract now records the error codes that differ between them, such as dot names, name-check order, trailing slashes, removed targets, and error paths, and marks them provisional until the public API redesign in #186. A side-by-side test pins 101 scenarios, including the path each error names. In 35 of them the families return different codes. A temporary `FsError` log across every package suite was identical before and after each change, and an adversarial review with six reproducer-driven workers found one regression, which is fixed: metadata options were read before their mode, owner, or times were validated.

- **Handle lifecycles (#180)**: Every file and directory handle now owns a scope forked from its opener's, one helper acquires all five open paths, and explicit close and scope cleanup share one release. Open counts live in one table keyed by inode, from which the live image derives its retained files. An adversarial review confirmed no regression and found two older close bugs, both fixed: a close refused with `VolumeBusy` released the handle anyway, and an interrupted scope close could leak an unlinked file. The explicit close decision records the lifecycle rules, including that an exclusive create interrupted after its commit keeps the file.

## 2026-09-24

- **Persistent tree rebuild (draft)**: A six-part audit of core (state model, public API, serialisation, overlay and watch and staging, consumers, Effect idioms) found behaviour correct and structure accreted: a 3,350-line engine closure with deep-copy staging and two duplicated operation families, four tree models for one tree, deltas that list every target object, and a 47-member caller with no service or layer. Recorded a draft decision to rebuild on a persistent tree value with one transaction runner, staged as refactor issues #178, #179, #180, #181, #182, #183 and design issues #184, #185, #186, #187, #188, with #189 owning the sequencing and handover discussion.

- **Agent filesystem landscape**: Added draft research surveying agent-oriented filesystems raised in the Alchemy Discord (Alchemy Sandbox and FUSE, AgentFS, Mesa, Archil, ArtifactFS, just-bash, Mirage, Airstore). It maps each idea onto existing overlays, deltas, tree transfer, and revisions, and tracks the resulting directions: #173 search and glob, #174 path-level delta merge, #175 an Effect AI toolkit and MCP example, and context on #28, #29, #30, #31, #153, and #154. The library stays Effect-first and treats other frameworks as prior art, not compatibility targets.

- **Tree transfer consumer (#29, third milestone)**: `apps/virtual-build` `measure` now streams its host package trees through `TreeTransfer.fromFileSystem` with `Stream.filter` and builds the volume with `toVolume`, replacing its hand-written walk. The selected workload is unchanged (2,532 files, 2,661 entries, 51,962,629 source bytes on the current install); fixtures now carry host modes and times, which raises the encoded size slightly.

- **Tree transfer host adapter (#29, second milestone)**: Added `TreeTransfer.fromFileSystem` and `toFileSystem` over any Effect `FileSystem`, plus `SinkCapabilities`, `SkippedEntry`, and report fields for skipped entries and degraded hard links. A representative tree round-trips through a real Node temporary directory within the declared losses: names, contents, link targets and topology, modes, and millisecond access and modification times survive; owners, change and birth times, and link metadata do not. Escape checks resolve through in-tree links before any link is created. Host-directory import and export moved off the deferred list; mirroring, deletion propagation, and owner preservation remain deferred.

- **Tree transfer (#29, first milestone)**: Added `TreeTransfer` to `@effect-vfs/memory`. It provides Stream sources (`fromCaller`, `fromSnapshot`) and sinks (`toCaller`, `toVolume`) over core fixture entries rooted at the transfer root, with a limits policy that defaults to a finite preset, a sink that rejects an existing destination and removes the tree it created on failure, and all-or-nothing new volumes. Memory's `FileSystem.copy` now runs on the same engine. A representative tree with nested directories, binary files, modes, timestamps, dangling and escaping symbolic links, hard links, and a non-UTF-8 name round-trips between callers and into a new volume. The design was stress-tested by a four-reviewer pass that removed about half the first draft's options. One amendment came during implementation: a `Caller` cannot take snapshots, so `fromCaller` reads live and `fromSnapshot` supplies the point-in-time read. Host filesystem adapters follow in the next milestone.

- **NFS interoperability and fault evidence**: Resolved #51. The pinned pynfs run is now repeatable: a known-failures file pins the suite and classifies every failure, and a pull-request workflow fails on an unlisted failure or a listed test that passes. The first repeated run found 79 failures instead of the recorded 77. CSESS16, CSESS16a, and CSESS29 reject RFC-required CREATE_SESSION answers made after the baseline, so a `disputed` class records them with their RFC citations. The decision also fixes which clients run in CI or as release gates, and which fault cases each profile stage requires.

- **pynfs gate review fixes**: An adversarial review of the gate found three ways it could report a pass it should not. It compared only the number of selected tests, it read a JSON output that records warnings and unsupported results as passes, and it ignored pynfs build failures. The gate now pins the selected test codes and reads pynfs's per-test outcome lines. It rebuilds generated modules from scratch, refuses a modified checkout, and times out a hung run. The workflow now also triggers on lockfile and build-configuration changes. RECC3 moved to a new `deferred-capability` class, since it needs the grace period of the `stateful` profile. The CSESS16 citations now state their actual force, and #167 owns the alternative reading.

## 2026-09-21

- **Guarded public writable NFS over R2**: Public `NfsServer` now accepts `writable: true` only with a power-loss-durable volume and explicit single-identity policy. `LiveVolume` carries a qualified provider tier; the R2 app opts in for a verified Cloudflare endpoint and one gateway. Independent macOS and Debian clients passed cross-client visibility, Debian passed restart and process-crash recovery, and the public profile passed a real lost R2 HTTP response during file `WRITE`: the client received `EIO` and a fresh gateway recovered complete bytes. Cloudflare's documented successful-write persistence supplies the remote power-loss contract; distributed ownership and unattended NFS state recovery remain outside this profile.

- **R2 writable NFS test app**: Added a private loopback app that composes the R2 live image store with the staged internal writable NFS handler, plus scoped local `AUTH_SYS` policy, an ignored `.env` template, and a mounted-client write, sync, rename, and restart checklist. A native macOS NFSv4.1 mount against R2 passed write, `fsync`, rename, readback, and recovery after a clean server restart. Its first run found a missing mapped-caller write grant in the NFS `ACCESS` reply; this was fixed with a regression test. Root `..` listing still needs an interoperability check.

- **Experimental R2 live image adapter**: Added a single-owner R2 image store with conditional S3 writes, generation and digest checks, and local failure tests. Real-bucket runs passed create, conditional conflicts, an injected lost HTTP response, competing owners, eight sequential same-key commits, and a public live-volume write and reopen across three fresh processes; all test objects were removed. Corrected the published limit to concurrent same-key writes. Recorded why Alchemy's current HTTP R2 client cannot carry the required condition, plus the remaining NFS and durability checks.

- **Remote agent filesystem access**: Distinguished direct TypeScript filesystem calls over HTTP or WebSocket from native NFS mounts, which require a TCP process outside Workers. Compared local NFS gateway and direct R2 or D1 access as follow-up paths.

- **Cloudflare remote volume storage options**: Compared DO SQLite, D1, and R2 for a remotely accessible live volume. Recorded the separate needs for a coherent volume owner, a persistence provider, and an NFS TCP gateway; no backend or public API has been selected.

- **Cloudflare Durable Object live image research**: Recorded the feasible `LiveImageStore` adapter, the 2 MB SQLite row limit, and the separate TCP gateway required for native NFS. Distinguished a shared-volume agent demo from a mounted writable export and left storage qualification as an open question.

## 2026-09-20

- **Memory adapter error boundary**: Aligned core error translation with Effect's system-error tags, preserved core causes, and labeled failed watch lookups as watch operations. Memory internal modules now pass through docgen, Effect's internal-export lint rule checks unused exports and public API leaks, and the memory declaration build strips internal exports before its consumer type check.

- **Memory adapter module boundaries**: Split conversion, file-handle cursors, tree traversal, and copy operations into focused internal modules. The public binding and its core ownership model remain the same.

- **Memory directory copy boundaries**: Rejected destination directory symlinks during overwrite and copying `/` into a descendant. Public adapter regressions verify that these cases cannot write outside the requested destination or create a recursive copy.

- **Read-only NFS beta and physical-cut handoff**: Made the NFS package publishable in the fixed release group and labeled its public read path accurately. Added a Linux prepare/verify kit and CI rehearsal for contributors with disposable hardware. The kit has not yet produced physical power-cut evidence; public writes and a stronger durability tier remain unavailable.
- **Internal NFS namespace and metadata mutations**: Added directory and symlink CREATE, LINK, atomic type-independent REMOVE, RENAME, and core-backed SETATTR. Wire tests cover change information, mapped authority, owner strings, partial attributes, and injected-image reopen. Public writable exports remain gated by storage qualification.
- **Regular-file NFS creation**: Added internal writable `OPEN` creation for ordinary, guarded, and both exclusive modes. Verifiers and initial attributes commit with the new file; conditional core child opens protect adapter checks from direct-caller races. Public exports remain read-only and storage qualification remains separate.
- **OPEN creation review fixes**: Confirmed and fixed existing-name attribute precedence, registered filehandle reuse at capacity, exact NFS mode application, and initial-size watch event order. Added wire and watch regression tests; the public export and exclusive modes remain unchanged.

- **Staged NFS OPEN creation**: Added internal ordinary and guarded regular-file creation through the core's atomic child-open operation. Core now accepts an initial size and an expected-child guard in the same candidate. Wire tests cover replay, stateids, authority, share and capacity rejection, replacement races, storage outcomes, and read-only precedence. Exclusive verifier modes remain a separate part of #125; the public export stays read-only.

- **Writable owner-string translation**: Chose canonical unsigned 32-bit decimal uid/gid strings for writable `SETATTR`, matching `GETATTR`; unsupported names return `BADOWNER`. The mapped core caller decides ownership authority; SETATTR maps ownership denial to PERM. Implementation and round-trip tests belong to #126. No domain or name mapper is added to the first writable profile.

- **SQLite guest kernel-panic gate**: Added a panic mode that verifies a changed guest boot ID and flushes test runtime files before crashes. One four-phase Debian/ext4 UTM run with the directory callback passed, including acknowledged-image recovery. Two forced-stop matrices still failed on guest boot hangs. Physical storage flush behavior remains unproven, so durability stays `memory-only`.

- **SQLite VM directory-sync qualification attempt**: Ran the callback in the Debian/ext4 UTM gates. Measured 4,096-byte SQLite VFS sectors, passed the ext4 loop near-budget and injected I/O fault cases, and reproduced acknowledged breaches under lying storage. Two VM hard-stop matrices failed because the guest hung on reboot. Host-device flush behavior remains unproven, so the configuration stays experimental and durability stays `memory-only`.

- **SQLite creation directory sync**: Added an application-supplied startup directory-sync operation after the SQLite path check and before schema creation. Startup fails if it reports an error. Tests cover first creation, existing databases, and reopen after a SQLite creator is killed before directory sync. The callback and storage stack still require configuration-specific qualification; durability stays `memory-only`.

- **SQLite temporary-space policy**: Restricted the live-image commit connection to one database, disabled cache spilling, kept eligible temporary files in memory, and truncated retained journals. Documented a database-plus-journal provisioning formula and recorded a disposable 4 MiB tmpfs shortage test. Physical-space reservation and power-loss qualification remain configuration dependent; durability stays `memory-only`.

- **SQLite successful-sync write faults**: Extended the test VFS to omit or reorder selected writes while reporting success. A twelve-case Linux matrix found three acknowledged lost-write cases that failed recovery and integrity checking. The other acknowledged cases and six unacknowledged transaction and commit cases recovered complete images. This records the storage-assumption limit; `Volume.durability` remains `memory-only`.

- **Bounded volume admission and watches**: Accepted a fourth core `Change` tag, `Rescan`, with per-subscriber queues, finite defaults, a retryable `VolumeBusy` admission result, and a `WatchOverflow` memory-adapter error. A focused probe confirmed the shared bounded PubSub failure mode. Updated the mutation contract and live-volume proposal; writable NFS and storage qualification remain separate.

## 2026-09-19

- **Staged NFS WRITE and COMMIT**: Added internal WRITE count, stability, stateid, storage-failure, and replay handling. The handler retains at most one read and one write handle across OPEN upgrade and downgrade cycles. WRITE and COMMIT share a verifier hashed from both volume incarnation and NFS server generation. Recorded the protocol rules and remaining prerequisites for the public writable export, which remains read-only.

- **Staged NFS read/write locks**: Recorded two-client conflict replies, partial range changes, replay, and bounded range storage in the internal writable handler. The public export remains read-only.

- **NFS upgrade permission continuity**: Recorded that a same-owner upgrade retains its earlier open handle and acquires only newly requested access, so later permission changes do not invalidate the held reservation.

- **Staged NFS write opens**: Recorded internal write-access reservations, upgrades, downgrades, and write-only stateid reads. The public export and `WRITE` remain read-only pending the qualified writable profile.

- **NFS replay admission**: Recorded the reserved replay capacity, consumed-slot marker, and cancellation boundary now used before state-changing compounds. Writable namespace and data operations still need dispatch-specific coverage.

- **Experimental SQLite live-image store**: Added an Effect `SqlClient` Layer with exclusive ownership, bounded full-image commits, image digest checks, and process-restart tests. Updated the implemented profile and separated shipped behavior from the remaining writable-volume proposal. Power-loss qualification, temporary journal-space bounds, and bounded watches remain open; the volume still reports `memory-only`.

- **NFS read-lock profile**: Aligned the read-only profile and protocol rules with bounded volatile read locks; write locks and full conflict handling remain in the writable profile. Corrected the live-volume proposal link to its watch-overflow constraint.

- **Live image store boundary**: Core now opens a live image through an injected `LiveImageStore` service. Applications provide a scoped storage Layer; core owns image validation and volume shutdown. No live-image storage provider is shipped.

- **NFS read-lock state**: Recorded bounded read-lock owner stateids, exact-range unlock, and lease cleanup in the NFS operation ledger. Write locks and read/write conflict replies remain part of the writable profile.

- **Live image boundary**: Added a versioned private image preserving live identity, counters, revisions, hard links, limits, and retained unlinked files. The injected store contract classifies commits as committed, rejected, or unknown; no built-in provider or stronger durability claim is included.

- **Live staging integration**: Connected a fake commit provider to the core volume engine. Candidate mutations now stage node graphs, retained objects, handle records, reference invalidations, and watch events; pure observations use the same gate. Confirmed storage rejection leaves the candidate invisible, unknown outcomes stop access, and failed final close releases its runtime handle while stopping service. Persistent encoding and SQLite remain open.

- **Durable staging inventory**: Identified the live node graph, retained unlinked objects, capability records, access-time writes, and watch events that must be staged and published together. The current coordinator now buffers events through commit, but remains separate from live engine operations.

- **Durable storage failure vocabulary**: Added three public `FsCode` values for definite storage rejection, unknown outcome, and unavailable volume, with exhaustive NFS `IO` mapping. Built-in memory volumes do not emit them; the durable-provider failure channels remain to be implemented.

- **Durable-volume design review**: Refined the live durable volume proposal to distinguish definite storage rejection, unknown operation outcome, and unavailable volume. Kept watch overflow in its separate draft and removed slow-watcher write rejection from the proposed provider. The first core slice remains a staged-state seam with a fake commit provider; full-image throughput needs a size limit before selecting the SQLite representation.

- **Live durable volume proposal**: Drafted private core mutation staging with a synchronous SQLite image commit, explicit unknown outcomes, recovery and resource bounds, and the required shared API and NFS replay changes. Kept the provider recommendation separate from accepted scope; no production code or writable dispatch changed.

- **Writable NFS scope**: Accepted the local single-user writable boundary, full relevant NFS open and lock state before trusted writes, core-backed mutation forms, synchronous durable replies, shared-volume durability, and a separate restart-recovery milestone. Recorded that the current live memory gate and explicit checkpoints do not yet provide a failure-safe commit boundary.

- **NFS networked identity and binding**: Implemented #74 and #75 with an application-supplied peer resolver and identity policy, per-identity VFS callers, a bounded caller cache, fail-closed RPC denial, mapped ACCESS, OPEN, READ, and replay checks, and explicit non-loopback opt-in. The networked profile is experimental pending a networked kernel-client gate.

- **Volume limits and usage**: Implemented issue #98 with public effective limits and a coordinated live usage sample. NFS reports `maxfilesize` for every live export and reports space and file-count totals only when the volume has representable bounds. `GETATTR` omits unsupported values, while `VERIFY` and `NVERIFY` use `NFS4ERR_ATTRNOTSUPP`. The read-only local attribute ledger now records these values as supported where bounded.

- **NFS error mapping**: Completed issue #99 with an exhaustive `FsError` to NFSv4.1 map and table test. Recorded operation-specific writable rules in the operations ledger and the accepted mapping decision. Writable dispatch, a core link-count limit, and ownership-specific `PERM` remain later work.

## 2026-09-18

- **Reference-based mutations**: Implemented issue #96 with additive parent-reference-and-name namespace operations, exact-object metadata and truncation methods, writable `openReference`, and atomic `openChildReference`. Pure revision results use Schema models; capability-carrying results remain interfaces. Core and adapters perform layered name validation, all creation operations accept initial timestamps, hard links never follow the source reference, successful namespace no-ops return equal revisions, and direct-object mutations retain `void` results. Focused tests cover identity, authority, create modes, timestamps, concurrent revision pairs, and writable unlinked-file lifetime.

- **NFS compound interrupt boundary**: Resolved issue #93. `compound` ran its body inside `Effect.uninterruptible`, and the read loop calling it is forked into the server scope, so closing that scope interrupted the loop and awaited it; an operation stalled in the backing store held scope closure open indefinitely. The blanket region is now a mask and each operation is dispatched through `restore`. The lease sweep, the compound parse, the replay-cache hit path, and the replay-slot commit stay uninterruptible, so a compound is abandonable between operations but never torn in half; the existing `onInterrupt` rollback, unreachable until now, restores the slot's sequence ID, cached reply, and retained bytes so a retry is accepted as a first attempt rather than refused misordered. The rule this sets is that an operation may be abandoned between operations and anything mutating server state guards itself within its own. Two places dropped an open from the open map outside the region that closed its handle: `CLOSE`, whose deletion sat in a following `tap`, and `revokeClient`, whose deletion was the statement after the awaited close; leaving the awaited region delivers a pending interrupt before the following step in both shapes, so the entry survived for the scope finalizer to close a second time. Both are now one region per handle, and revocation stays interruptible between opens. Shutdown is bounded by the longest single operation, with two paths still unbounded when an export call never settles: one operation's own uninterruptible region, and the periodic lease sweep, which runs uninterruptibly and closes each expired client's opens. A deadline on export calls would bound both and stays open.

- **Snapshot-v1 schema**: Snapshot records intentionally use `_tag` as their variant discriminator; `kind` remains a semantic filesystem entry kind elsewhere. While version 1 is being solidified, persisted snapshots from earlier schema revisions may need regeneration after incompatible corrections; the persistence package stores snapshot bytes unchanged and does not migrate them. Timestamp spellings are checked before bigint conversion and accept at most 128 digits.

## 2026-09-17

- **Snapshot timestamp decoding**: Snapshot v1 now decodes timestamp strings into internal bigint values and bounds their spelling and numeric magnitude to 128 decimal digits. It accepts alternate spellings such as leading zeroes and `-0`, while emitted snapshots normalize them through `String(bigint)`. Fixtures, live metadata, overlay comparison, NFS-facing metadata, and snapshot-delta identity remain bigint-based.

- **Writable adapter and VFS capability boundary**: Resolved issue #46 with two decisions after a research pass over RFC 8881, the FUSE low-level API, the ganesha FSAL, Linux nfsd, Buildbarn, nfs4j, and durability vocabularies. `Caller` gains additive `(directoryReference, nameBytes)` mutation operations mirroring the path operations one to one, returning the new reference and the affected directory's revision before and after the change from one gate hold; `openReference` gains write access and `openChildReference` performs lookup-or-create-and-open atomically, with initial timestamps settable at create so an exclusive-create verifier fits the bigint-nanosecond fields. Share reservations and locks stay adapter-only with a documented boundary. `Volume` gains a `memory-only` durability tier, a random incarnation token reused for write and cookie verifiers, readable limits, and a live usage query; export writability, checkpoint scheduling, and identity mapping stay application composition. Moved the three `gap(#46)` attribute rows to `deferred(writable)` under #48 and pointed the profile ladder, deferred capabilities, and NFS research at the two decisions. No code changed.

- **NFS connection and lease lifecycle**: Resolved issues #69 and #70. The connection finalizer no longer takes the handler state gate: `Effect.ensuring` runs a finalizer uninterruptibly and `Semaphore.withPermits` waits through `restore`, so a finalizer that took the gate could not be interrupted out of the wait and was held for as long as another connection's compound ran. `disconnect` never needed the gate, because its body is one synchronous mutation whose effects are already tolerated at a compound's yield points. Expired leases are now swept on a half-lease schedule forked into the handler scope as well as before each compound, so an abandoned client's opens and retained replay bytes no longer stay charged until the scope closes; retained bytes come from a global budget, so enough abandoned sessions would have refused replay caching to healthy clients. `disconnect` still does not touch lease state, since Section 18.37.3 ties the lease to the client ID. A compound that stalls in the backing store still delays its own connection's shutdown because `compound` runs uninterruptibly; that path is tracked separately under #93.

- **Reference operation authority**: Resolved issue #76. `observeMetadata` and `readLinkReference` check nothing on the referenced object by design, matching POSIX `stat` and `readlink` and the path-based `stat`, `lstat`, and `readLink`: the path prefix is authorized when the reference is obtained, and an unreadable metadata read would hide a mode `0o000` entry from `ls -l` in a readable directory. Recorded the per-operation rule in the object-references and permissions contracts, corrected the #45 decision line that described the omission as a gap, and covered both operations with a non-privileged caller against a mode `0o000` file and symbolic link. No behaviour changed. The `AccessDenied` split into `NFS4ERR_ACCESS` and `NFS4ERR_PERM` is deferred to the writable profile under #77.

- **Snapshot delta identity goldens**: Pinned a second golden digest over a populated fixture that reaches every element of the semantic identity encoding, since the existing empty-snapshot digest covered almost none of it and the semantic-mutation table regenerates both sides with the current encoder and so cannot detect wire drift. Confirmed the same fixture hashes identically before and after the delta audit refactor, and recorded in the contract that a deliberate encoding change must bump the algorithm identifier rather than regenerate a digest alone.

- **Snapshot delta entry order**: Applying a delta now orders directory entries by raw name bytes instead of `localeCompare`, so ICU and non-ICU Node builds reconstruct the same order from the same delta. The comparator sorts the basename bytes it already holds rather than decoding base64 on every comparison. Recorded the applied-order guarantee in the snapshot-deltas contract and covered it with an unsorted apply assertion.

- **Deferred adapter contract coverage resolved**: Resolved issue #40. Replaced the seven deferred follow-ups in the shared adapter suite with unconditional assertions and recorded the decisions behind them. The portable contract now requires `BadResource` from a handle used after its scope closes, `AlreadyExists` from `copy` with `overwrite: false`, `utimes` as the failing method name, both timestamps under `preserveTimestamps`, and unprivileged `chmod` and `chown`. Added deterministic interruption coverage for derived stream and sink handles by signalling handle acquisition through a `Deferred`, plus watcher readiness and sentinel-based cleanup coverage. Measured Effect's Node platform adapter against the tightened suite: it diverges on four requirements and needs privileges for ownership, so the suite stays memory-only and the divergences are recorded in the contract rather than tolerated by the assertions. Running the same suite under the Bun runtime remains open; `BunFileSystem.layer` re-exports `NodeFileSystem.layer`, so it would test the runtime rather than a second adapter. No public behaviour changed.

## 2026-09-16

- **Domain subdirectories**: Nested the two crowded directories by domain. Decisions moved into `decisions/core/`, `decisions/overlay/`, and `decisions/nfs/`; the NFS research and profiles moved into `research/nfs/` and `profiles/nfs/`. Package, adapter, persistence, and build decisions stay flat because each domain has fewer than three concepts. Every link and relative source path was rewritten, the three section indexes were regrouped, and the NFS package README was re-pointed. No concept content changed.

- **Watch event overflow drafted**: Recorded that the watch hub's unbounded `PubSub` grows without limit whenever a subscriber reads slower than the mutation rate, that `publishUnsafe` bypasses the PubSub strategy so bounding alone only converts growth into silent loss, and that comparable filesystem APIs that can drop events (inotify, ReadDirectoryChangesW, FSEvents) signal it with a rescan contract, while kqueue avoids overflow structurally by coalescing per vnode and Node signals nothing. Left the marker carrier, adapter behaviour, per-subscriber accounting and capacity open.

- **Bundle spring cleaning**: Audited every concept against code and CI. Moved the implemented object-reference and mutation-revision contracts from `research/` to `contracts/`; trimmed the two overlay research drafts to their open questions and marked them stable; normalised types to Contract, Decision, Architecture, Implementation Profile, Project Profile, Research Report, Reference, Evidence, and Workflow; grounded the 24 early decisions with sources and deprecated the two grab-bag decisions in favour of the focused contracts; added the NFS package to the dependency model, system boundaries, project overview, implemented profile, and validation evidence; corrected the CI sequence and the four-package Changesets group in both workflows; cross-linked overlay capture with the snapshot delta contract; repaired footnotes; added the missing test sources; and recorded the Linux mount-gate run in the preview app's conformance baseline.

- **NFS authentication and export policy**: Resolved issue #45. Kerberos and RPCSEC_GSS are a permanently unmet MUST, so no profile claims conformance; RPCSEC_GSS credentials now answer `AUTH_TOOWEAK`; `read-only-networked` is specified as a trusted-network profile whose application-supplied policy maps `AUTH_SYS` identity and peer address to VFS identities that the server mints callers for, with non-loopback binding behind that policy and an explicit opt-in; ACCESS is documented as advisory in `read-only-local`; owner strings stay numeric; UNIX-domain sockets count as local addresses; the `SP4_MACH_CRED` row became a rejection by design. Added the decision and networked profile, updated the ladder, local profile, deferred capabilities, three ledgers, and the package README; opened #74, #75, #76, #77.

- **NFS connection binding and backchannels**: Sessions now record which connections carry which channel, `DESTROY_SESSION` enforces that association, and the server sends CB_COMPOUND callbacks using the credential the client authorized in `csa_sec_parms`. Backchannels, connection binding, and trunking moved from `read-only-networked` into `read-only-local`, leaving Kerberos as that ladder's only unmet MUST. The operations and protocol-rules ledgers, the profile, and the package README were updated together.

## 2026-09-15

- **NFS Section 15.2 audit**: Corrected error codes and compound rules that neither pynfs nor the native client exercised: OPEN share reservations with `SHARE_DENIED` instead of `OPENMODE`, `NO_GRACE` and `BAD_STATEID` for unsupported claims, `SYMLINK` and `WRONG_TYPE` for OPEN, READ, and COMMIT on non-regular objects, `NOTDIR` for CREATE, REMOVE, RENAME, and SECINFO_NO_NAME, current and saved stateids travelling with filehandles, per-operation `BADXDR`, `BADCHAR` for slash and NUL, `FSCHARSET_CAP4_ALLOWS_ONLY_UTF8`, state protection rejected as Linux nfsd does, CREATE_SESSION slot consumption on failure, BIND_CONN_TO_SESSION and BACKCHANNEL_CTL decoded and answered instead of OP_ILLEGAL, `LOCKED` for anonymous READ against a deny-read reservation, a misplaced SEQUENCE judged in place, OPEN4_CREATE validated before `ROFS`, `WRONG_TYPE` for READLINK, filehandles registered only when the `filehandle` attribute is requested, `TOO_MANY_OPS` judged from the compound header count, LOCKT read-lock types answering NFS4_OK, OPEN_DOWNGRADE masking delegation-want bits, CREATE_SESSION renewing the lease and refusing channels below two operations or with RPCSEC_GSS callback parameters, `maxfilesize` withdrawn from the advertised attributes to gap #46, and the pynfs classification arithmetic corrected (61 read-only exclusions, no re-run); the preview mount instructions drop the client-side `ro` so the server's `ROFS` is what a native client exercises. Updated the three ledgers.

- **NFS read-only protocol completion**: Implemented the remaining REQUIRED operations for the read-only-local profile, NOTSUPP for must-not-implement and optional operations, RFC 8881 Section 18.35.4 client-record cases with principals, CREATE_SESSION guards, ACCESS from mode bits, per-entry rdattr_error, and seven more attributes; removed the undefined `NFS4ERR_RESOURCE`; recorded the pinned pynfs baseline as evidence and updated the three ledgers and the profile.

- **NFS profile ladder and coverage ledgers**: Accepted the two-axis model of capability profiles (read-only-local, read-only-networked, writable, stateful) and maturity labels (experimental, preview, stable) with an evidence ladder; added the read-only-local profile and three ledgers mapping RFC 8881 operations, attributes, cross-cutting rules, errata, and clients to current status; recorded the undefined `NFS4ERR_RESOURCE` code as a gap; pointed deferred capabilities and the NFS research at the ladder.

## 2026-09-13

- **Volume durability and identity facts**: Implemented the ordered durability vocabulary, separately branded stable identity and per-construction incarnation tokens, explicit `Crypto.Crypto` entropy, and direct NFS projection to `fsid`, filehandles, write verifiers, and cookie verifiers while retaining an independent NFS server generation.

- **NFS negotiated reply sizing**: Replaced worst-case reply rejection with minimum preflight bounds and encoded-size enforcement, allowing macOS compounds whose actual replies fit the negotiated channel.

- **Platform-neutral NFS transport**: Changed NFS to require Effect's `SocketServer` service so applications choose the Bun, Node, or another platform implementation and binding, while NFS still rejects non-loopback addresses.

- **Virtual filesystem module boundary**: Kept the documented capability API in the public facade while separating runtime models, path handling, the coordinated live-volume engine, and fixture construction into cohesive internal modules.

- **Opaque snapshot TypeIds**: Aligned Snapshot and SnapshotDelta with Effect-style string TypeIds and moved snapshot-delta representation state behind the internal implementation seam.

- **Atomic watch registration**: Coordinated subscriber activation with volume mutations so committed events cannot be dropped while a watch is registering.

- **Byte path value semantics**: Defined opaque `BytePath` equality and hashing by its ordered bytes and added Effect-style pipe composition without exposing its representation.

- **Effect file-handle input compatibility**: Aligned negative-seek cursor preservation and required `readAlloc` runtime validation with the installed Effect `FileSystem` contract while retaining zero-default truncation.

- **NFS review corrections**: Grounded the macOS interoperability summary in issue #39 and the protocol claims in focused tests; removed the unsupported packet-trace claim.

- **Standalone NFS preview app**: Moved the runnable fixture out of the library package into a private workspace app with macOS mount, verification, troubleshooting, and cleanup instructions.

- **NFS configuration defaults**: Added frozen finite resource presets and optional server and limit overrides while retaining a complete validated runtime policy.

- **NFS schema-owned configuration**: Replaced the public interface-only limit model with Effect schemas, explicit `ByteSize` budgets, and a one-way public-to-internal normalization boundary.

- **NFS adversarial hardening**: Corrected client-incarnation recovery, negotiated channel enforcement, slot replay accounting, stateid and READDIR wire forms, session teardown, compound interruption atomicity, decode-error boundaries, and open-handle ownership; added an explicit pending-replacement limit and focused behavioral coverage.

- **Native macOS NFS evidence**: Verified mount, listing, reads, symlink traversal, hard-link identity, live VFS mutation refresh, read-only rejection, restart remount, and clean unmount; retained the privileged Linux-client gate.

- **Experimental NFS preview**: Accepted and implemented the private localhost-only read-only package boundary, core object-observation primitives, bounded RPC/XDR transport, volatile NFSv4.1 sessions and filehandles, browse/read operations, scoped server API, and runnable example. Retained the incomplete real-client browse/read gate and full RFC conformance exclusions.

- **Live object identity and revisions**: Implemented canonical volume-local object references, deletion lifetime, caller-authorized reference operations, runtime mutation revisions, and coherent owned directory observations while keeping snapshot version 1 unchanged.

## 2026-09-12

- **Effect-native snapshot limits**: Changed encoded and decoded snapshot work budgets to exact `ByteSize.ByteSize` values and kept persistence comparisons exact through SQLite.

- **Effect-native volume limits**: Changed volume, file, and path byte limits to exact `ByteSize.ByteSize` values while retaining numeric entry limits and the uint32 dense-file ceiling.

- **Effect RC 114 ByteSize adoption**: Updated the memory adapter to Effect's branded file metadata sizes and bigint seek contract, and changed snapshot-delta byte budgets to `ByteSize.ByteSize` while keeping record counts numeric.

- **Effect-native snapshot identity**: Replaced the internal SHA-256 implementation with the platform-neutral `Crypto.Crypto` service and added an explicit canonical-identity byte limit.

- **Portable snapshot deltas implemented**: Added exact base-dependent reconstruction, base-verified path inspection, an Effect Schema byte codec, canonical semantic SHA-256 identity, same-path inherited payloads, strict hostile-input validation, shared finite limits across every operation, and focused behavior evidence.

- **Portable snapshot delta interface**: Accepted an opaque exact delta with Schema encoding, path-oriented inspection, canonical semantic base identity, a dedicated base-mismatch error and shared finite resource policies. Kept wire layout and measured preset values as implementation research.

## 2026-09-10

- **Overlay parity evidence**: Recast the research scenario table as a broader parity matrix and distinguished representative executed overlay coverage from remaining cases.

- **Overlay API semantics**: Clarified reusable Effect execution, typed configuration and image failures, and the in-process scope of summary schemas containing opaque byte paths.

- **Overlay v1 implementation**: Added the snapshot-based overlay workspace contract, shared whole-file copy-on-write behavior, identity-based final summaries, paired complete capture, adapter and checkpoint evidence, and explicit remaining exclusions.

- **Overlay design consolidation**: Added issue #8 research and four accepted decision concepts covering v1 scope, base ownership, content sharing and final-difference capture. Consolidated repeated policy, separated deferred delta research, and identified remaining planning cases through independent agent reviews. Overlay implementation remains pending.

- **Checkpoint provenance**: Grounded the stable persistence decision and validation claim in the design issue, implementation, behavior tests, and separate-process restart test.

- **NFS draft concepts**: Added object-reference and mutation-revision proposals, connected them to existing contracts, and grounded the NFS direction in current implementation sources and issue discussion. Removed the claim that historical probes remain in the checkout.

- **Phase 2 provenance**: Removed legacy `.docs` resources from concept metadata. Current claims now resolve to maintained code, tests, package manifests, CI configuration, standards, or the concepts themselves.
- **Initialization**: Migrated durable project knowledge from `.docs` into an OKF v0.2 bundle while retaining `.docs` for comparison during Stage 1.

## 2026-10-21

- Adopt published Effect 4.0.5 with portable local glob behavior, exact bigint metadata and supported adapter options. Keep unreleased entry, lstat and crypto-service replacements behind explicit TODOs.
