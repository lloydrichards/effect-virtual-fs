# @effect-vfs/core

## 0.13.1

### Patch Changes

- [#508](https://github.com/lloydrichards/effect-virtual-fs/pull/508) [`f480560`](https://github.com/lloydrichards/effect-virtual-fs/commit/f48056097cc494c409e80bdf1415fa72c8e41052) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Preserve validation errors as `cause` for invalid search queries and tree transfer options, and as a `Redacted` cause for invalid checkpoint limits.

## 0.13.0

### Minor Changes

- [#481](https://github.com/lloydrichards/effect-virtual-fs/pull/481) [`6a65504`](https://github.com/lloydrichards/effect-virtual-fs/commit/6a6550423732acee02c9170bec02cbc9272b24ca) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Upgrade `effect` to `~4.2.1` (4.2.1 or a later 4.2 patch).

- [#484](https://github.com/lloydrichards/effect-virtual-fs/pull/484) [`436e486`](https://github.com/lloydrichards/effect-virtual-fs/commit/436e486cc3bd43c621221e132289621ef2cf2dac) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Use the optional `caller.stat.references(refs)` method to read metadata for several object references in input order. A queued writer can run between checks, so later results can reflect its changes.

## 0.12.1

### Patch Changes

- [#476](https://github.com/lloydrichards/effect-virtual-fs/pull/476) [`becb528`](https://github.com/lloydrichards/effect-virtual-fs/commit/becb528b323c2f32b4fd483d9e36c2c6d53a2e78) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce synchronous request overhead for mounted reads and existence checks.

- [#477](https://github.com/lloydrichards/effect-virtual-fs/pull/477) [`0c4e402`](https://github.com/lloydrichards/effect-virtual-fs/commit/0c4e40210bc8428e1f3f582d98d3499303405b23) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce synchronous filesystem overhead for transactions with no changes to publish.

- [#475](https://github.com/lloydrichards/effect-virtual-fs/pull/475) [`87fbc99`](https://github.com/lloydrichards/effect-virtual-fs/commit/87fbc99b42df558c86a4d453647f4d0dab1a7e3b) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce path resolution overhead when a directory is already at the requested root.

- [#451](https://github.com/lloydrichards/effect-virtual-fs/pull/451) [`fc6ffff`](https://github.com/lloydrichards/effect-virtual-fs/commit/fc6fffff868be7f7fe45b4b60af775a85af98a9f) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce repeated path lookups when writing whole files through core.

- [#432](https://github.com/lloydrichards/effect-virtual-fs/pull/432) [`85bd3f6`](https://github.com/lloydrichards/effect-virtual-fs/commit/85bd3f60ac811fdc1789bb953137de757b944045) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Require Effect 4.1.5 or a later 4.1 patch release. PostgreSQL and Cloudflare D1 users also need the matching Effect SQL package.

- [#468](https://github.com/lloydrichards/effect-virtual-fs/pull/468) [`0944870`](https://github.com/lloydrichards/effect-virtual-fs/commit/094487004196d52a8a0d23b94c4510202a06eb63) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Speed up mounted Node existence checks by looking up the path without building file stats.

- [#448](https://github.com/lloydrichards/effect-virtual-fs/pull/448) [`ae730fd`](https://github.com/lloydrichards/effect-virtual-fs/commit/ae730fd7a3ebba404628063b9d1fe882d1f698ba) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce path lookups for synchronous Node VFS overwrites ([#444](https://github.com/lloydrichards/effect-virtual-fs/issues/444)).

- [#472](https://github.com/lloydrichards/effect-virtual-fs/pull/472) [`c641e59`](https://github.com/lloydrichards/effect-virtual-fs/commit/c641e59e6f5e90c612d7070dcdb241de6beb4695) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce path dispatch overhead for virtual filesystem operations, including mounted reads and existence checks.

- [#470](https://github.com/lloydrichards/effect-virtual-fs/pull/470) [`779494b`](https://github.com/lloydrichards/effect-virtual-fs/commit/779494b6467074fba689a25e3e1c9ff2b13a7ed8) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce mounted whole-file read latency by skipping unused path preparation.

- [#460](https://github.com/lloydrichards/effect-virtual-fs/pull/460) [`1c72f69`](https://github.com/lloydrichards/effect-virtual-fs/commit/1c72f69f2d15b2c1b1c177ed85c0bf1c4b0d647f) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Speed up streamed writes and partial overwrites of large in-memory files.

- [#467](https://github.com/lloydrichards/effect-virtual-fs/pull/467) [`029bcd2`](https://github.com/lloydrichards/effect-virtual-fs/commit/029bcd2aca61bf88196ca9905e78af06787f13dc) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Speed up synchronous stat calls on plain paths, including mounted Node file reads.

- [#469](https://github.com/lloydrichards/effect-virtual-fs/pull/469) [`a762663`](https://github.com/lloydrichards/effect-virtual-fs/commit/a76266397b644fc52349d618ce9650f2568d238b) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce metadata work when synchronous whole-file reads only return bytes.

- [#457](https://github.com/lloydrichards/effect-virtual-fs/pull/457) [`4ca778a`](https://github.com/lloydrichards/effect-virtual-fs/commit/4ca778ac15a19817266ba4d8ccb9a90bda25e8f5) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Speed up mounted Node directory listings and whole-file reads.

- [#473](https://github.com/lloydrichards/effect-virtual-fs/pull/473) [`9b2929e`](https://github.com/lloydrichards/effect-virtual-fs/commit/9b2929eee778b646ea723ae03c30de54410c9e19) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce the cost of validating simple paths for mounted reads and existence checks.

- [#474](https://github.com/lloydrichards/effect-virtual-fs/pull/474) [`6d8cc06`](https://github.com/lloydrichards/effect-virtual-fs/commit/6d8cc06e271b7cc7fcba688fe620578dee44b538) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce synchronous filesystem overhead when there is no pending cleanup.

- [#464](https://github.com/lloydrichards/effect-virtual-fs/pull/464) [`f2e5057`](https://github.com/lloydrichards/effect-virtual-fs/commit/f2e50570be86dc063092b6d20ea8e28744fa8ee2) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce copying when encoding snapshot and live-image records.

- [#450](https://github.com/lloydrichards/effect-virtual-fs/pull/450) [`32d6ce8`](https://github.com/lloydrichards/effect-virtual-fs/commit/32d6ce8c8140505df2a5dea74368db4583948075) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce path lookups for default whole-file reads through the Node virtual filesystem provider.

- [#454](https://github.com/lloydrichards/effect-virtual-fs/pull/454) [`04f520e`](https://github.com/lloydrichards/effect-virtual-fs/commit/04f520e832570dfe09601b2e2227ee2f861445ee) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Speed up overwriting existing files through the core filesystem, including writes through symlinks.

- [#463](https://github.com/lloydrichards/effect-virtual-fs/pull/463) [`1cad38d`](https://github.com/lloydrichards/effect-virtual-fs/commit/1cad38d5ea44fe1027b61cf7f9bca9a376e4b4ad) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Speed up snapshot encoding by reusing the canonical Base64 output.

- [#466](https://github.com/lloydrichards/effect-virtual-fs/pull/466) [`20555af`](https://github.com/lloydrichards/effect-virtual-fs/commit/20555aff6abf4818e6b8d07786141a48e39c875c) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce metadata copying on repeated whole-file reads when access time stays unchanged.

- [#458](https://github.com/lloydrichards/effect-virtual-fs/pull/458) [`f1882ea`](https://github.com/lloydrichards/effect-virtual-fs/commit/f1882eaeaff356ff57cf6700309b3e21b2c4539f) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Speed up typed and recursive directory listings on mounted Node filesystems.

- [#465](https://github.com/lloydrichards/effect-virtual-fs/pull/465) [`68e4b60`](https://github.com/lloydrichards/effect-virtual-fs/commit/68e4b60875851c4e1d8af9ccedc2da033f04e941) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Speed up Base64 encoding for snapshot and live-image payloads.

## 0.12.0

### Minor Changes

- [#430](https://github.com/lloydrichards/effect-virtual-fs/pull/430) [`dd9989d`](https://github.com/lloydrichards/effect-virtual-fs/commit/dd9989d1e69e53ef1f9b532168328828896acf6d) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Merge two overlays so edits to a file follow its rename. When two overlays move the same file to different destinations, the merge reports one conflict covering the original path and both destinations.

  Start both overlays from the same snapshot. Capture them after editing, then merge and apply the delta if there are no conflicts.

  ```ts
  const handoff = Effect.gen(function*() {
    const ours = yield* Vfs.captureOverlayForMerge(leftOverlay)
    const theirs = yield* Vfs.captureOverlayForMerge(rightOverlay)
    const result = yield* Vfs.mergeOverlayCaptures(base, ours, theirs)

    if (result.conflicts.length !== 0) return { ours, theirs, conflicts: result.conflicts }

    return yield* Vfs.applySnapshotDelta(base, result.delta)
  })
  ```

  Keep the captures in the same process to resolve conflicts. Retry with the same base and captures in the same order. Pass every choice so far in `resolutions`. Each choice pairs a returned conflict `key` with `take` set to `"ours"`, `"theirs"`, or `"base"`.

### Patch Changes

- [#417](https://github.com/lloydrichards/effect-virtual-fs/pull/417) [`d71a8ba`](https://github.com/lloydrichards/effect-virtual-fs/commit/d71a8ba58464afbba59f68e54fcd68c9bda81bcf) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Snapshot captures reuse cached results after `stat`, `access`, and file-handle sync ([#365](https://github.com/lloydrichards/effect-virtual-fs/issues/365)).

- [#388](https://github.com/lloydrichards/effect-virtual-fs/pull/388) [`bf8f297`](https://github.com/lloydrichards/effect-virtual-fs/commit/bf8f29740412bfd42c793e8c1d73ad87c3d8c9fb) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Long-lived volumes release compatibility state for retired filesystem objects and closed handles.

## 0.11.1

### Patch Changes

- [`54d49ca`](https://github.com/lloydrichards/effect-virtual-fs/commit/54d49ca695f057b330b5522411d0c966f0052330) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reclaim a detached directory from durable storage when the last caller retaining it closes.

- [`204e49c`](https://github.com/lloydrichards/effect-virtual-fs/commit/204e49c485ef90d1223cc5efe71c7456ace51a3f) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Skip the volume usage scan when a handle write fits inside the current file.

- [#332](https://github.com/lloydrichards/effect-virtual-fs/pull/332) [`758af16`](https://github.com/lloydrichards/effect-virtual-fs/commit/758af1616ea55623a3f37fdca13098d494496e6b) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Include the preview filesystem engine in the core package so external installations can create and use volumes.

- [`ce0e9f4`](https://github.com/lloydrichards/effect-virtual-fs/commit/ce0e9f4396628e5887614fc5de167739eb417a43) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Return `FileTooLarge` from path truncate when a signed 64-bit length exceeds both the file quota and JavaScript's safe integer range, matching handle truncate and setattr.

- [`aadb459`](https://github.com/lloydrichards/effect-virtual-fs/commit/aadb4591ccb5173e262d68dca23a5c7af24f8633) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Avoid copying earlier names for each additional hard link when capturing a snapshot.

- [`f8a26b3`](https://github.com/lloydrichards/effect-virtual-fs/commit/f8a26b3fb1b8696c2fce2a9d1c06d042e89fb42a) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Report removal of an overwritten name to volume watchers when the watched file has another hard link.

- [`8fcc724`](https://github.com/lloydrichards/effect-virtual-fs/commit/8fcc7249bcb09e3e0e4eeb65ebc648a40f190b8f) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Allow snapshots of admitted volumes whose file contents and names exceed the default preview export limits.

## 0.11.0

### Minor Changes

- [#326](https://github.com/lloydrichards/effect-virtual-fs/pull/326) [`d29c273`](https://github.com/lloydrichards/effect-virtual-fs/commit/d29c273929be4c8be69633156319ad5be45b1b0f) Thanks [@wikirik-agent](https://github.com/wikirik-agent)! - Require Effect `~4.1.4`. Core, memory and NFS replace `Crypto` requirements with `Digest` and `SecureRandom`; persistence stores require `Digest`. Existing `NodeCrypto.layer` and `BunCrypto.layer` wiring continues to work.

  The memory filesystem and testing decorator now expose `readDirectoryEntries`.

## 0.10.0

### Minor Changes

- [`3e205c4`](https://github.com/lloydrichards/effect-virtual-fs/commit/3e205c43672c2964b1bff930ca68051cbfb4a0d2) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Add opt-in synchronous memory-volume execution. Cooperative scheduling remains the default; callers and handles share their volume's mode.

  ```ts
  const volume = yield * Vfs.make({ execution: "sync" })
  ```

  The same option works with fixture, snapshot and overlay constructors and the memory adapter's `layerFromFixture`. Sync mode rejects reentry with `VolumeBusy` and releases scoped ownership before the active operation returns. Live storage does not support this mode. Large operations can block the thread; construction, snapshot processing and stream consumption may still suspend. This does not add a native Node filesystem provider.

- [`97d7ae2`](https://github.com/lloydrichards/effect-virtual-fs/commit/97d7ae293d70c800f1fca47db036458b88c82aaa) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Require Effect 4.0.5 and support positioned reads, final-component `noFollow`, watch readiness, and permission-aware access checks.

  Explicit read positions accept nonnegative signed-64-bit bigint offsets, including EOF beyond Number.MAX_SAFE_INTEGER, without moving the cursor. Globbing propagates closed-caller and handle failures rather than returning an empty result. Denied link probes propagate without enabling globstar descent.

  Metadata device, inode, and link-count fields now use bigint. Keep these values as bigint when comparing identities, for example `info.dev === 0n`.

  Globbing now matches Unicode characters and absolute patterns, returns depth-first results, prunes exclusions before reading directories, and skips unreadable directories reached through wildcards. Named unreadable directories still fail. Directory reads may update access times. Sort returned paths explicitly when global ordering is required.

  Crypto provider failures are defects. Filesystem and storage I/O failures retain their domain errors. Continue providing the matching runtime `Crypto` layer; the unreleased service split remains deferred.

- [`893381c`](https://github.com/lloydrichards/effect-virtual-fs/commit/893381c8df0a9decd25ac019357e76b50cebac35) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Add `@effect-vfs/node`, a direct Node `VirtualProvider` over shared synchronous memory volumes, and the checked core adapter binding.

  ```ts
  const volume = yield * Vfs.make({ execution: "sync" })
  const provider = yield * NodeVirtualProvider.bind(volume)
  provider.writeFileSync("/message.txt", "shared with Effect callers")
  ```

  Binding is scoped. Handles preserve Node cursors, positioned I/O and open-unlinked lifetime. The initial profile targets Node 26.11.1 with `--experimental-vfs`; watches and mounted filesystem/loader integration remain outside this release's qualification.

- [`730c02b`](https://github.com/lloydrichards/effect-virtual-fs/commit/730c02b1777c91c66b8a9441bbf1b47529fd8171) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reject null caller options and preserve admission and availability errors before validating reference keys.

  Live-image providers may return `{ _tag: "Rejected", cause }` when no storage write was attempted. R2 and SQLite preserve pre-write hashing defects and allow retry without disabling the volume. Uncertain storage outcomes still disable access.

  Whole-file `Caller.writeFile` now returns the committed file's `ObjectReference`, including overwrites and no-op writes. Callers that ignore the result continue to work. Copy cleanup uses this identity without looking the path up again, preserving concurrent replacements. Copy also preserves empty symlink targets and restores directory modes when handle acquisition fails.

  ```ts
  const reference = yield * caller.writeFile("/file", bytes, { access: "write", create: "exclusive" })
  ```

- [`724d317`](https://github.com/lloydrichards/effect-virtual-fs/commit/724d317a1108f7df38d12b490c2dbbdf76559dbe) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Selected core, memory, and persistence APIs now support data-first and data-last calls, including snapshot construction and deltas, transfer sources and sinks, filesystem bindings, and S3 adapter construction. Fixed-argument caller mutations and file-handle `pwrite` and `seek` also support both call styles.

  For example:

  ```ts
  const report = snapshotEffect.pipe(Effect.flatMap(Search.glob(query)))
  const volume = entries.pipe(TreeTransfer.toVolume({ owner: true }))
  const write = pathEffect.pipe(Effect.flatMap(caller.writeFile(bytes, options)))
  ```

### Patch Changes

- [#325](https://github.com/lloydrichards/effect-virtual-fs/pull/325) [`e9ccff1`](https://github.com/lloydrichards/effect-virtual-fs/commit/e9ccff1798bc384ac001f8d120e227929f2629a3) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Qualify the filesystem packages against Effect 4.0.7 and update the persistence package's S3 client. Restrict Effect peers to the compatible 4.0 patch line while the newer crypto API requires a separate migration.

  Implement Effect's new `lstat` method in the memory adapter and its testing decorator.

  Follow Effect's updated finalizer failure semantics: when transfer or copy cleanup fails, the original failure remains in the cause as a defect alongside the cleanup defect. Failures without a cleanup defect remain typed failures.

## 0.9.0

### Minor Changes

- [#288](https://github.com/lloydrichards/effect-virtual-fs/pull/288) [`50d5587`](https://github.com/lloydrichards/effect-virtual-fs/commit/50d55877bfc4fc250d8d753cddf927218b39a3f7) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `LiveVolume.makeRegistry` shares live volumes across scopes using canonical storage keys. Optional idle retention avoids reopening stores between borrowers.

  ```ts
  import { LiveVolume } from "@effect-vfs/core"
  import { ByteSize, Effect, Layer } from "effect"

  // Each key must identify one canonical storage location.
  declare const storeFor: (key: string) => Layer.Layer<LiveVolume.LiveImageStore>

  const program = Effect.gen(function*() {
    const registry = yield* LiveVolume.makeRegistry({
      store: storeFor,
      volume: { maxImageBytes: ByteSize.megabytes(1), volume: {} },
      capacity: 8,
      idleTimeToLive: "5 seconds"
    })
    return yield* Effect.scoped(Effect.gen(function*() {
      const volume = yield* registry.get("workspace")
      const caller = yield* volume.caller()
      return yield* caller.stat("/")
    }))
  }).pipe(Effect.scoped)
  ```

  Keep the registry's scope open until all borrowers finish. Idle entries count toward capacity and retain storage locks.

  SQLite live stores now release their exclusive lock before closing the client, allowing a registry to reopen the database on Bun 1.2.21.

- [#290](https://github.com/lloydrichards/effect-virtual-fs/pull/290) [`b88efde`](https://github.com/lloydrichards/effect-virtual-fs/commit/b88efde0a818853a3575ca1d2c32e8c75fff5f4f) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `Caller.withRoot` confines a caller's paths, references, handles, and watches to a directory. `MemoryFileSystem.bindCaller` exposes that caller as an Effect `FileSystem` with the same root, working directory, credentials, and umask.

  ```ts
  import { VirtualFileSystem as Vfs } from "@effect-vfs/core"
  import { MemoryFileSystem } from "@effect-vfs/memory"
  import { Effect } from "effect"

  const program = Effect.gen(function*() {
    const volume = yield* Vfs.make()
    const admin = yield* volume.caller()
    yield* admin.mkdir("/workspace")
    const agent = yield* admin.withRoot("/workspace")
    const fs = yield* MemoryFileSystem.bindCaller(agent)
    yield* fs.writeFileString("/output.txt", "done")
    return yield* admin.readFile("/workspace/output.txt")
  }).pipe(Effect.scoped)
  ```

  The root follows the directory's identity after a rename. Existing hard links can still share file contents across roots. `withDirectory` continues to change only the working directory.

  Scoped temporary cleanup follows renamed directories and preserves replacements at the original path. Custom structural `Caller` implementations must provide `withRoot`, `watch`, and `limits`.

### Patch Changes

- [#283](https://github.com/lloydrichards/effect-virtual-fs/pull/283) [`2fd33e4`](https://github.com/lloydrichards/effect-virtual-fs/commit/2fd33e458b1020ec8ac4f5123bbafafd234e7fa5) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Speed up file creation in large directories while preserving directory listing order and snapshot isolation.

- [#288](https://github.com/lloydrichards/effect-virtual-fs/pull/288) [`a1c7840`](https://github.com/lloydrichards/effect-virtual-fs/commit/a1c784077ca27bbbfed0b06ce3a71ab05c504c9e) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Stop creating tracing spans in package operations. Applications can add spans around the operations they want to trace.

- [#292](https://github.com/lloydrichards/effect-virtual-fs/pull/292) [`ee57e86`](https://github.com/lloydrichards/effect-virtual-fs/commit/ee57e86544142324d9ad88179e2fe939580790e8) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce path-resolution and confined-handle ancestry-check overhead while preserving live revocation.

## 0.8.0

### Minor Changes

- [#261](https://github.com/lloydrichards/effect-virtual-fs/pull/261) [`d861a32`](https://github.com/lloydrichards/effect-virtual-fs/commit/d861a3202dae7b297559a5de4729f8a7191ee18d) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `Search.glob` finds snapshot paths with Unicode-aware globs and reports coverage and skipped entries. Use `Search.scanGlob` to stream paths.

  ```ts
  import { Search, VirtualFileSystem as Vfs } from "@effect-vfs/core"
  import * as BunCrypto from "@effect/platform-bun/BunCrypto"
  import { Effect, Stream } from "effect"

  const program = Effect.gen(function*() {
    const volume = yield* Vfs.fromFixture({
      entries: [{ kind: "file", path: "/😀.ts", bytes: new Uint8Array() }]
    })
    const snapshot = yield* volume.snapshot
    const query = { root: "/", include: ["?.ts"] } as const
    const report = yield* Search.glob(snapshot, query)
    const paths = yield* Stream.runCollect(Search.scanGlob(snapshot, query))
    return { report, paths }
  })

  Effect.runPromise(program.pipe(Effect.provide(BunCrypto.layer))).then(console.log)
  ```

- [`33beb85`](https://github.com/lloydrichards/effect-virtual-fs/commit/33beb859f47965971b4275d93b6e2dd19c7e5ad6) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `mergeSnapshotDeltas` combines changes from two deltas built against the same base snapshot. Conflicts appear in the result, and `resolutions` can select either side for each conflict.

  ```ts
  import { VirtualFileSystem as Vfs } from "@effect-vfs/core"
  import * as BunCrypto from "@effect/platform-bun/BunCrypto"
  import { Effect } from "effect"

  const program = Effect.gen(function*() {
    const volume = yield* Vfs.fromFixture({ entries: [] })
    const base = yield* volume.snapshot
    const ours = yield* Vfs.makeOverlay(base)
    const theirs = yield* Vfs.makeOverlay(base)
    const bytes = new TextEncoder().encode("hello")
    yield* (yield* ours.caller()).writeFile("/ours.txt", bytes, { access: "write", create: "exclusive" })
    yield* (yield* theirs.caller()).writeFile("/theirs.txt", bytes, { access: "write", create: "exclusive" })
    const result = yield* Vfs.mergeSnapshotDeltas(
      base,
      yield* Vfs.diffSnapshots(base, (yield* ours.capture()).snapshot),
      yield* Vfs.diffSnapshots(base, (yield* theirs.capture()).snapshot)
    )
    const merged = yield* Vfs.fromSnapshot(yield* Vfs.applySnapshotDelta(base, result.delta))
    return new TextDecoder().decode(yield* (yield* merged.caller()).readFile("/theirs.txt"))
  })

  Effect.runPromise(program.pipe(Effect.provide(BunCrypto.layer))).then(console.log)
  // hello
  ```

- [`8c410e7`](https://github.com/lloydrichards/effect-virtual-fs/commit/8c410e7877cf81f0fa1713d7eece13a9dd0caa0d) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Search snapshot content with `Search.lines`, `Search.files`, or `Search.countLines`. Each returns a report with coverage and skipped entries. Their `scan*` counterparts stream results.

  ```ts
  import { Search, VirtualFileSystem as Vfs } from "@effect-vfs/core"
  import * as BunCrypto from "@effect/platform-bun/BunCrypto"
  import { Effect, Stream } from "effect"

  const program = Effect.gen(function*() {
    const volume = yield* Vfs.fromFixture({
      entries: [{ kind: "file", path: "/note.ts", bytes: new TextEncoder().encode("// TODO: finish\n") }]
    })
    const snapshot = yield* volume.snapshot
    const query = {
      root: "/",
      include: ["**/*.ts"],
      pattern: Search.Pattern.cases.Literal.make({ pattern: "TODO" })
    } as const
    const report = yield* Search.lines(snapshot, query)
    const paths = yield* Stream.runCollect(Search.scanFiles(snapshot, query))
    return { report, paths }
  })

  Effect.runPromise(program.pipe(Effect.provide(BunCrypto.layer))).then(console.log)
  ```

### Patch Changes

- [`7b8d32c`](https://github.com/lloydrichards/effect-virtual-fs/commit/7b8d32c2c85601159abf5544fa8cb2e4bbdbf4d6) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Durable handle cleanup persists reclaimed space even when the pending-operation limit is full, and stops the volume if persistence fails.

- [`c9c1678`](https://github.com/lloydrichards/effect-virtual-fs/commit/c9c167890271e21587ff3ab60f8d34f978d46f51) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Durable volumes now enforce pending-operation and watch-event limits and compare default capacity limits consistently.

## 0.7.1

### Patch Changes

- [#247](https://github.com/lloydrichards/effect-virtual-fs/pull/247) [`7beaeab`](https://github.com/lloydrichards/effect-virtual-fs/commit/7beaeabc3b003076bb3f208d1a387fc82eca3030) Thanks [@lloydrichards](https://github.com/lloydrichards)! - The packages now require stable Effect `^4.0.0` instead of `4.0.0-rc.117`. Update Effect and any platform or SQLite driver packages to `4.0.0` together. SQL consumers now import `SqlClient` from `effect/sql/SqlClient`.

## 0.7.0

### Minor Changes

- [#233](https://github.com/lloydrichards/effect-virtual-fs/pull/233) [`68613c2`](https://github.com/lloydrichards/effect-virtual-fs/commit/68613c2704de6b238bad4306088f7f0727e561e3) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Volume constructors and the memory filesystem layer now require an Effect Crypto service for secure volume identifiers and reference keys. Provide a platform Crypto layer when building these services, for example `Effect.provide(BunCrypto.layer)`.

## 0.6.0

### Minor Changes

- [`ed86941`](https://github.com/lloydrichards/effect-virtual-fs/commit/ed869410b0fddee9b74f981003614bde5688ba36) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `Caller.setattr` changes a target's size, owner, mode, and times in one operation. If any attribute fails validation or permission checks, none of the attributes change. Pass `expected: { revision }` to reject an update when the target has changed since you read it.

  ```ts
  const metadata = yield * caller.stat("/bin/tool")
  yield * caller.setattr("/bin/tool", {
    mode: 0o755,
    expected: { revision: metadata.revision }
  })
  ```

- [#191](https://github.com/lloydrichards/effect-virtual-fs/pull/191) [`ee41936`](https://github.com/lloydrichards/effect-virtual-fs/commit/ee419360725c0d5ff8313c4f8e4544263b6b927c) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `VfsError` now exposes the underlying failure as `cause`. Errors with a cause no longer compare equal to otherwise identical errors without one. If you compare errors with `Equal`, match the fields you need instead:

  ```ts
  const sameFailure = left.code === right.code && left.operation === right.operation
  ```

- [#226](https://github.com/lloydrichards/effect-virtual-fs/pull/226) [`649dfbe`](https://github.com/lloydrichards/effect-virtual-fs/commit/649dfbea39e5c683ae1e1430775f18bbec60f815) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Snapshot deltas now contain one change per changed path, and snapshot identities have new values. Deltas saved by earlier releases no longer decode or validate. Recompute stored deltas from the snapshots they connect:

  ```ts
  const fresh = yield * Vfs.diffSnapshots(base, target)
  const bytes = yield * Schema.encodeEffect(Vfs.SnapshotDeltaFromBytes())(fresh)
  ```

  `maxDeltaRecords` now counts changes. `maxOutputRecords` and `maxInheritedRecords` limit nodes in the applied target and nodes retained from the base. These limits are checked when you create or apply a delta, so review any custom limits before upgrading.

- [#216](https://github.com/lloydrichards/effect-virtual-fs/pull/216) [`1004c17`](https://github.com/lloydrichards/effect-virtual-fs/commit/1004c176e0fa5eeae1f31dab30e9fcfa43c7a868) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Ownership failures now return `NotPermitted` (EPERM) instead of `AccessDenied` (EACCES). Mode-bit denials still return `AccessDenied`. If you handle ownership failures by error code, accept the new code:

  ```ts
  Effect.catchIf(
    (error) => error.code === "AccessDenied" || error.code === "NotPermitted",
    () => Effect.succeed(forbidden)
  )
  ```

  Exhaustive matches on `VfsError.code` also need a `NotPermitted` case. NFS maps it to `NFS4ERR_PERM` for CREATE, OPEN, and SETATTR; `MemoryFileSystem` maps it to `PermissionDenied`.

- [#210](https://github.com/lloydrichards/effect-virtual-fs/pull/210) [`c9ff94a`](https://github.com/lloydrichards/effect-virtual-fs/commit/c9ff94ab8edc5a75c60eac00aa6c9371b953face) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Public schemas are now importable from their own modules, including `Metadata`, `Watch`, `Snapshot`, and `BytePath`. The main `VirtualFileSystem` export still re-exports them.

  ```ts
  import { Metadata } from "@effect-vfs/core/Metadata"
  import { Change } from "@effect-vfs/core/Watch"
  import { Schema } from "effect"

  const decodeMetadata = Schema.decodeUnknownEffect(Metadata)
  const isCreate = Schema.is(Change.cases.Create)
  ```

- [`0362a15`](https://github.com/lloydrichards/effect-virtual-fs/commit/0362a157405a9db3d8f13f555e300222167e356d) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `ReferenceKey` lets you save an object reference and resolve it after reopening a live volume. A key from another volume or epoch, a removed object, or an altered key fails with a distinct `VfsError` code.

  ```ts
  const key = yield * volume.referenceKey(reference)
  const sameObject = yield * volume.resolveReferenceKey(key)
  ```

  Live images written by earlier releases cannot be opened because they lack the key data. Regenerate those images before upgrading. Keys from a restored snapshot or overlay do not resolve against the original volume.

- [#222](https://github.com/lloydrichards/effect-virtual-fs/pull/222) [`60e4a61`](https://github.com/lloydrichards/effect-virtual-fs/commit/60e4a6151704a81ca35b1c0cce13b5ddb70c3331) Thanks [@lloydrichards](https://github.com/lloydrichards)! - File, directory, and handle reads now use relatime: they refresh access time when it is no newer than modification or status-change time, or when it is at least 24 hours old. Repeated reads that do not refresh access time avoid a live-image commit.

  ```ts
  const first = yield * caller.readFile("/notes")
  const second = yield * caller.readFile("/notes") // no access-time update if relatime does not require one
  ```

- [#223](https://github.com/lloydrichards/effect-virtual-fs/pull/223) [`1585192`](https://github.com/lloydrichards/effect-virtual-fs/commit/15851928691c633845161471b2f6dab8f792d761) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `Volume.watch({ scope })` watches one object and its subtree, following the object through renames. `Volume.watch` is now a function, so existing volume-wide watches must call `volume.watch()`.

  ```ts
  const allChanges = yield * volume.watch()
  const work = yield * caller.lookup("/work")
  const workChanges = yield * volume.watch({ scope: work })
  ```

  A scoped stream ends when its object loses its last name. Pass `recursive: false` to watch only the object itself.

- [#215](https://github.com/lloydrichards/effect-virtual-fs/pull/215) [`06a9086`](https://github.com/lloydrichards/effect-virtual-fs/commit/06a90860558f8231c5f9426ff212dad861d08d04) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `Caller` now accepts a path, object reference, or open handle as a `Target`, and the packages use one `VfsError` family. This changes existing calls and error handling across the fixed release group.

  Replace `*Reference`, `*Handle`, and `*Bytes` methods with the corresponding `Caller` method. Use `Vfs.Entry(directory, name)` for an entry relative to a directory. Use `Vfs.Target.Path` for path options such as `followFinalSymlink`:

  ```ts
  // Before
  const work = yield * fs.lookupReference(root, encoder.encode("work"))
  const metadata = yield * fs.lstat("/link")

  // After
  const work = yield * fs.lookup(Vfs.Entry(root, "work"))
  const metadata = yield * fs.stat(
    Vfs.Target.Path({ path: "/link", followFinalSymlink: false })
  )
  ```

  `stat` now returns `Metadata` with a `revision`; `readDirectory` returns entries and a directory revision; `readLink` and `realPath` return bytes; `pread` returns `{ bytes, eof }`; and `access` returns the granted bits. Update callers that use the old return values. Match failures on `VfsError.code` and `operation`; `error.path` is now a `BytePath`.

  `Volume.layer`, `Caller.layer`, and the other volume layers replace manual service wiring. Volume construction no longer requires a `Crypto` service. Remove `CurrentFileSystem`, `makeCrypto`, and `layerCrypto` from applications that used them.

- [`bfff016`](https://github.com/lloydrichards/effect-virtual-fs/commit/bfff016dc75b22473aa022455decc87f1c9887c2) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `@effect-vfs/core/Testing` provides a fresh volume and caller for Effect tests, plus helpers for callers with other identities and watch streams.

  ```ts
  import * as Testing from "@effect-vfs/core/Testing"

  const test = Effect.gen(function*() {
    const caller = yield* Vfs.Caller
    yield* caller.mkdir("/work")
  }).pipe(Effect.scoped, Effect.provide(Testing.layer()))
  ```

- [#224](https://github.com/lloydrichards/effect-virtual-fs/pull/224) [`c9cce23`](https://github.com/lloydrichards/effect-virtual-fs/commit/c9cce232b55f9bf24745a133527ba562afbc5743) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `Caller` can walk a tree, create missing directories recursively, and remove a directory tree. Recursive `mkdir` applies all created directories together; recursive `remove` stops at the first failure.

  ```ts
  yield * caller.mkdir("/work/src/lib", { recursive: true })
  const entries = yield * Stream.runCollect(caller.walk("/work"))
  yield * caller.remove("/work", { recursive: true })
  ```

  `walk` reports symbolic links without following them and accepts depth, entry, and byte limits. `remove` with `force` ignores only a missing target, not a missing descendant.

- [#225](https://github.com/lloydrichards/effect-virtual-fs/pull/225) [`7a47c57`](https://github.com/lloydrichards/effect-virtual-fs/commit/7a47c571ee15d00db71f78164d1994e5344b65df) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Snapshot and live image bytes now use newline-delimited JSON. Bytes saved by earlier releases no longer load, even though the format header still says `version: 1`. Regenerate stored checkpoints and live images from their source volumes or fixtures before upgrading:

  ```ts
  const volume = yield * Vfs.fromFixture(fixture)
  yield * checkpoints.save("baseline", yield * volume.snapshot)
  ```

  `encodeSnapshotStream` and `decodeSnapshotSink` process snapshot bytes in chunks. Existing `encodeSnapshot` and `decodeSnapshot` calls still work with a single byte array:

  ```ts
  const bytes = yield * Vfs.encodeSnapshot(snapshot, limits)
  const decoded = yield * Stream.run(Stream.succeed(bytes), Vfs.decodeSnapshotSink(limits))
  ```

  `DecodeLimits` gains `maxLineBytes`, which defaults to `maxEncodedBytes`. `encodeSnapshot` now checks the same limits as decoding. Snapshot entries can also be read with `snapshotEntries(snapshot, root)` without restoring a volume.

- [#217](https://github.com/lloydrichards/effect-virtual-fs/pull/217) [`45deedb`](https://github.com/lloydrichards/effect-virtual-fs/commit/45deedb3ff694ebd2c7037e85973030b634170dc) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `typedMode` combines `Metadata.kind` and permission bits into a POSIX `st_mode`. `Metadata.mode` continues to contain permission bits only.

  ```ts
  import { S_IFDIR, S_IFMT, typedMode } from "@effect-vfs/core/Metadata"

  const stMode = typedMode(yield * caller.stat("/src"))
  const isDirectory = (stMode & S_IFMT) === S_IFDIR
  ```

### Patch Changes

- [`967878b`](https://github.com/lloydrichards/effect-virtual-fs/commit/967878bd34e4e3d018c69d271108ff9cb7f5ef68) Thanks [@lloydrichards](https://github.com/lloydrichards)! - File and directory opens now release their handles when their scope closes during a pending open, and a `VolumeBusy` close remains retryable.

- [#230](https://github.com/lloydrichards/effect-virtual-fs/pull/230) [`7e55719`](https://github.com/lloydrichards/effect-virtual-fs/commit/7e55719806017f42b4eb8cbd3b71630ae7b6e3ad) Thanks [@lloydrichards](https://github.com/lloydrichards)! - An interrupted live-volume mutation no longer exposes uncommitted changes to later reads.

- [#203](https://github.com/lloydrichards/effect-virtual-fs/pull/203) [`730ce13`](https://github.com/lloydrichards/effect-virtual-fs/commit/730ce13d3f5514f9069887478ee12d36aaeafc58) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Concurrent `stat`, lookup, snapshot, and overlay observations no longer wait for one another, while pending mutations still take priority.

- [`c75d5f0`](https://github.com/lloydrichards/effect-virtual-fs/commit/c75d5f0693cd47aac6de183a59c296885ef93aec) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Live-volume mutations no longer copy the whole tree before committing, and objects changed by one operation now report the same revision.

- [#230](https://github.com/lloydrichards/effect-virtual-fs/pull/230) [`7e55719`](https://github.com/lloydrichards/effect-virtual-fs/commit/7e55719806017f42b4eb8cbd3b71630ae7b6e3ad) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Operations that leave a live volume unchanged no longer write a new image.

## 0.5.0

### Minor Changes

- [#155](https://github.com/lloydrichards/effect-virtual-fs/pull/155) [`5750a62`](https://github.com/lloydrichards/effect-virtual-fs/commit/5750a621a08cfa2785b1c8818f2a1576187ba5e1) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Qualified live image stores can report their durability tier. The experimental writable NFS profile accepts only a volume that reports `survives-power-loss` and has an explicit identity policy.

  For example, an application can qualify its single-gateway R2 store with `durability: "survives-power-loss"` and call `NfsServer.make({ volume, writable: true, peer, policy })`.

## 0.4.0

### Minor Changes

- [#128](https://github.com/lloydrichards/effect-virtual-fs/pull/128) [`34b912a`](https://github.com/lloydrichards/effect-virtual-fs/commit/34b912ad2f9a9aa55d4b3d76fdc4d1bc98540539) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Expose `VirtualFileSystemError` as a public module with constructible `FsError` and `ConfigurationError` classes. Existing `VirtualFileSystem` error exports remain available.

- [#106](https://github.com/lloydrichards/effect-virtual-fs/pull/106) [`9acfa79`](https://github.com/lloydrichards/effect-virtual-fs/commit/9acfa796e0a76686b91fcfb045ac5b5426ba337b) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Volumes now expose an ordered durability level, a stable logical identity, and a fresh incarnation for each construction.

  They also expose effective `limits` and a live `usage` effect. For example, `yield* volume.usage` returns the current content byte and directory entry totals, including bytes retained by an open unlinked file.

  Volume construction now requires an Effect `Crypto.Crypto` service so identities come from an explicit platform entropy source. For example:

  ```ts
  import { VirtualFileSystem as Vfs } from "@effect-vfs/core"
  import * as BunCrypto from "@effect/platform-bun/BunCrypto"
  import { Effect } from "effect"

  const volume = Vfs.make().pipe(Effect.provide(BunCrypto.layer))
  ```

- [`49313a0`](https://github.com/lloydrichards/effect-virtual-fs/commit/49313a0ddc0b5fca4d4d850f4ded4e1439435938) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `Volume.usage`, `watch`, `snapshot`, `caller`, and overlay observations now include `FsError` in their failure types. `MemoryFileSystem.bind` also exposes `FsError` if its volume is unavailable. In-memory volumes do not emit storage failures.

- [#105](https://github.com/lloydrichards/effect-virtual-fs/pull/105) [`a1f3e76`](https://github.com/lloydrichards/effect-virtual-fs/commit/a1f3e76f3689b2095f4efb36ac0406da227b56bc) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Add reference-based mutation operations for changing filesystem objects and directory entries without resolving absolute paths.

  Callers can now create, link, rename, remove, open, and modify objects relative to a live directory or object reference while receiving stable identities and directory revision transitions.

  `Caller.removeReference` removes either a file or an empty directory in one coordinated operation. `Caller.mkdirReference` accepts `exactMode: true` with an explicit mode when the caller has already applied its umask.

  `Caller.accessReference` checks permissions on an exact object without resolving a path.

  `Caller.openChildReference` can set initial size and ownership atomically. Use `expectedChild: null` to require an absent entry, or pass a reference with its observed revision and timestamps to reject a changed child before opening or truncating it.

- [`77daba8`](https://github.com/lloydrichards/effect-virtual-fs/commit/77daba8ed9cbc0c99e19beace63120834d1bba0e) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `FsCode` now includes `StorageRejected`, `OutcomeUnknown`, and `VolumeUnavailable` for durable storage failures. In-memory volumes do not emit these codes.

- [#139](https://github.com/lloydrichards/effect-virtual-fs/pull/139) [`f54cccc`](https://github.com/lloydrichards/effect-virtual-fs/commit/f54cccc7dd0fd581b86e568fda155f90b5a08842) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Volumes now bound work waiting for admission and retain a finite number of events per watch subscriber. An excess operation fails with retryable `VolumeBusy` before it changes the volume. A subscriber that loses events receives a `Rescan` change and must rescan; it can continue using the same core watch. Configure the limits with `maxPendingOperations` and `maxWatchEvents`.

  The memory `FileSystem.watch` stream ends on overflow with a platform error identified by `MemoryFileSystem.isWatchOverflow`. Open a new memory watch before rescanning its path. NFS maps `VolumeBusy` to `NFS4ERR_DELAY`; its public export remains read-only.

- [#117](https://github.com/lloydrichards/effect-virtual-fs/pull/117) [`ced5052`](https://github.com/lloydrichards/effect-virtual-fs/commit/ced5052b374a8b1235cc32826e408404ee0f296c) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Add a provider-neutral live image boundary and `LiveImageStore` service. Applications can supply a scoped storage Layer; core stages each mutation, validates recovered images, and stops the volume after an uncertain commit.

- [#146](https://github.com/lloydrichards/effect-virtual-fs/pull/146) [`62e04d2`](https://github.com/lloydrichards/effect-virtual-fs/commit/62e04d27f813e98fa090df2c80822242bbd0c005) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `openChildReference` can set a new regular file's initial size in the same atomic operation that creates and opens it. An optional expected child rejects replacement races before changing the target.

## 0.3.1

### Patch Changes

- [#89](https://github.com/lloydrichards/effect-virtual-fs/pull/89) [`a533d31`](https://github.com/lloydrichards/effect-virtual-fs/commit/a533d3160c7d3c11941d16b998bb692cf9a759d6) Thanks [@lloydrichards](https://github.com/lloydrichards)! - The public API now carries compiled `@example` blocks, and the docs build executes them and asserts their printed output, so a snippet cannot drift from what the code actually does

- [#100](https://github.com/lloydrichards/effect-virtual-fs/pull/100) [`3888ff3`](https://github.com/lloydrichards/effect-virtual-fs/commit/3888ff389f721f0cf6df7ffb080e5a719adee6b4) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Snapshot records now use `_tag` as their variant discriminator, and timestamp decoding accepts bounded alternate bigint spellings.

- [#81](https://github.com/lloydrichards/effect-virtual-fs/pull/81) [`097ba94`](https://github.com/lloydrichards/effect-virtual-fs/commit/097ba948194efa164b98bf33ae923941e31c8933) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `applySnapshotDelta` now orders directory entries by byte value regardless of the runtime.

  Applied snapshots previously sorted entry names with `localeCompare`, so the same delta could yield differently ordered entries on ICU and non-ICU Node builds. Entries now follow the byte order used everywhere else in the delta layer. Deltas themselves are unaffected, since they never carried entry order.

- [#86](https://github.com/lloydrichards/effect-virtual-fs/pull/86) [`3e7a58b`](https://github.com/lloydrichards/effect-virtual-fs/commit/3e7a58be83691603d8787c5fafe784937af02536) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `FsError` and `ConfigurationError` now carry a message, so a failed cause reads as more than a bare tag.

  `FsError` reports the operation and code, for example `open failed with NotFound`; it deliberately omits the path, which may be raw bytes or caller data. `ConfigurationError` names the option it rejected.

- [`49c9990`](https://github.com/lloydrichards/effect-virtual-fs/commit/49c99900669e74a8f139e6628b09237a8c8775b8) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Metadata and symlink failures now name the path the caller passed.

  A denied `utimes` reported its path as `/`, because the authorization call passed a hard-coded root. It now carries the caller's path, or omits it when the target is a handle, matching `chmod`. Resolving through a symlink whose target breaks a per-component length limit reported the synthetic expansion of that target rather than the path under traversal, so a link with an over-long component reported the target instead of the link.

## 0.3.0

### Minor Changes

- [`ca776e0`](https://github.com/lloydrichards/effect-virtual-fs/commit/ca776e0501a1ffe47989b05f64431eba97ca4d76) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Expose stable object references and coordinated mutation revisions for adapters that need path-independent identity and reliable cache invalidation.

- [`3dd7516`](https://github.com/lloydrichards/effect-virtual-fs/commit/3dd75165544e93e2898b6a25c3735e29465865df) Thanks [@lloydrichards](https://github.com/lloydrichards)! - `BytePath` values now support byte-wise Effect equality, hashing, and pipe composition.

- [`111a8c4`](https://github.com/lloydrichards/effect-virtual-fs/commit/111a8c4035252c81eec392a534e8dcfc7b84dbe1) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Opaque snapshot and snapshot-delta values now use Effect-style string TypeIds.

### Patch Changes

- [`133cd1c`](https://github.com/lloydrichards/effect-virtual-fs/commit/133cd1ca6d99da5c8f4bdab391a34a5d32e9b5df) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Volume watch registration is now coordinated with mutations so committed events are not lost while a watcher starts.

## 0.2.0

### Minor Changes

- [`fdd20a8`](https://github.com/lloydrichards/effect-virtual-fs/commit/fdd20a815ca0a35c4c07eaa4678be8e9300c4d04) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Create, inspect, Schema-encode, decode, and apply portable snapshot deltas with finite resource policies and Effect's
  platform-neutral `Crypto.Crypto` service for base identity.

  For example:

  ```ts
  const delta = yield * Vfs.diffSnapshots(base, target)
  const bytes = yield * Schema.encodeEffect(Vfs.SnapshotDeltaFromBytes())(delta)
  const restored = yield * Vfs.applySnapshotDelta(
    base,
    yield * Schema.decodeEffect(Vfs.SnapshotDeltaFromBytes())(bytes)
  )
  ```

- [`5b54bcb`](https://github.com/lloydrichards/effect-virtual-fs/commit/5b54bcb375d6391c808a096820b3d0f879d255b8) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Filesystem, snapshot, and snapshot-delta byte limits now use Effect's `ByteSize` type.

  Pass values such as `ByteSize.mebibytes(4)` instead of raw byte counts when configuring `VolumeOptions`,
  `Snapshot.DecodeLimits`, or `SnapshotDeltaLimits`.

## 0.1.0

### Minor Changes

- [`68d4902`](https://github.com/lloydrichards/effect-virtual-fs/commit/68d4902658ae2c95647216a829475269213a4473) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Add snapshot-based overlay workspaces with shared immutable file contents, final-difference summaries, and matching complete capture.
