# @effect-vfs/persistence

## 0.13.1

### Patch Changes

- [#508](https://github.com/lloydrichards/effect-virtual-fs/pull/508) [`f480560`](https://github.com/lloydrichards/effect-virtual-fs/commit/f48056097cc494c409e80bdf1415fa72c8e41052) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Preserve validation errors as `cause` for invalid search queries and tree transfer options, and as a `Redacted` cause for invalid checkpoint limits.

- [#490](https://github.com/lloydrichards/effect-virtual-fs/pull/490) [`5f7d383`](https://github.com/lloydrichards/effect-virtual-fs/commit/5f7d3839a6e2c8e7056fd4bf9bdcc83d78ba6715) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Update the S3 client used by the R2 transport from `@aws-sdk/client-s3` 3.1164.0 to 3.1197.0.
- Updated dependencies [[`f480560`](https://github.com/lloydrichards/effect-virtual-fs/commit/f48056097cc494c409e80bdf1415fa72c8e41052)]:
  - @effect-vfs/core@0.13.1

## 0.13.0

### Minor Changes

- [#481](https://github.com/lloydrichards/effect-virtual-fs/pull/481) [`6a65504`](https://github.com/lloydrichards/effect-virtual-fs/commit/6a6550423732acee02c9170bec02cbc9272b24ca) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Upgrade `effect` to `~4.2.1`. For PostgreSQL, also install `@effect/sql-pg@~4.2.1`. For Cloudflare D1, install `@effect/sql-d1@~4.2.1`. Both SQL packages are optional for other adapters.

### Patch Changes

- Updated dependencies [[`9dc54ee`](https://github.com/lloydrichards/effect-virtual-fs/commit/9dc54ee24c8dcbb693ca8ec9c3a1c242b3a24a29), [`436e486`](https://github.com/lloydrichards/effect-virtual-fs/commit/436e486cc3bd43c621221e132289621ef2cf2dac)]:
  - @effect-vfs/core@0.13.0

## 0.12.1

### Patch Changes

- [#432](https://github.com/lloydrichards/effect-virtual-fs/pull/432) [`85bd3f6`](https://github.com/lloydrichards/effect-virtual-fs/commit/85bd3f60ac811fdc1789bb953137de757b944045) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Require Effect 4.1.5 or a later 4.1 patch release. PostgreSQL and Cloudflare D1 users also need the matching Effect SQL package.
- Updated dependencies [[`becb528`](https://github.com/lloydrichards/effect-virtual-fs/commit/becb528b323c2f32b4fd483d9e36c2c6d53a2e78), [`0c4e402`](https://github.com/lloydrichards/effect-virtual-fs/commit/0c4e40210bc8428e1f3f582d98d3499303405b23), [`87fbc99`](https://github.com/lloydrichards/effect-virtual-fs/commit/87fbc99b42df558c86a4d453647f4d0dab1a7e3b), [`fc6ffff`](https://github.com/lloydrichards/effect-virtual-fs/commit/fc6fffff868be7f7fe45b4b60af775a85af98a9f), [`85bd3f6`](https://github.com/lloydrichards/effect-virtual-fs/commit/85bd3f60ac811fdc1789bb953137de757b944045), [`0944870`](https://github.com/lloydrichards/effect-virtual-fs/commit/094487004196d52a8a0d23b94c4510202a06eb63), [`ae730fd`](https://github.com/lloydrichards/effect-virtual-fs/commit/ae730fd7a3ebba404628063b9d1fe882d1f698ba), [`c641e59`](https://github.com/lloydrichards/effect-virtual-fs/commit/c641e59e6f5e90c612d7070dcdb241de6beb4695), [`779494b`](https://github.com/lloydrichards/effect-virtual-fs/commit/779494b6467074fba689a25e3e1c9ff2b13a7ed8), [`1c72f69`](https://github.com/lloydrichards/effect-virtual-fs/commit/1c72f69f2d15b2c1b1c177ed85c0bf1c4b0d647f), [`029bcd2`](https://github.com/lloydrichards/effect-virtual-fs/commit/029bcd2aca61bf88196ca9905e78af06787f13dc), [`a762663`](https://github.com/lloydrichards/effect-virtual-fs/commit/a76266397b644fc52349d618ce9650f2568d238b), [`4ca778a`](https://github.com/lloydrichards/effect-virtual-fs/commit/4ca778ac15a19817266ba4d8ccb9a90bda25e8f5), [`9b2929e`](https://github.com/lloydrichards/effect-virtual-fs/commit/9b2929eee778b646ea723ae03c30de54410c9e19), [`6d8cc06`](https://github.com/lloydrichards/effect-virtual-fs/commit/6d8cc06e271b7cc7fcba688fe620578dee44b538), [`f2e5057`](https://github.com/lloydrichards/effect-virtual-fs/commit/f2e50570be86dc063092b6d20ea8e28744fa8ee2), [`32d6ce8`](https://github.com/lloydrichards/effect-virtual-fs/commit/32d6ce8c8140505df2a5dea74368db4583948075), [`04f520e`](https://github.com/lloydrichards/effect-virtual-fs/commit/04f520e832570dfe09601b2e2227ee2f861445ee), [`1cad38d`](https://github.com/lloydrichards/effect-virtual-fs/commit/1cad38d5ea44fe1027b61cf7f9bca9a376e4b4ad), [`20555af`](https://github.com/lloydrichards/effect-virtual-fs/commit/20555aff6abf4818e6b8d07786141a48e39c875c), [`f1882ea`](https://github.com/lloydrichards/effect-virtual-fs/commit/f1882eaeaff356ff57cf6700309b3e21b2c4539f), [`68e4b60`](https://github.com/lloydrichards/effect-virtual-fs/commit/68e4b60875851c4e1d8af9ccedc2da033f04e941)]:
  - @effect-vfs/core@0.12.1

## 0.12.0

### Minor Changes

- [#350](https://github.com/lloydrichards/effect-virtual-fs/pull/350) [`62173cd`](https://github.com/lloydrichards/effect-virtual-fs/commit/62173cd399cc736facb789cc1056a2fbad508910) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Store live filesystem images in Cloudflare D1 with an Effect D1 client.

  Install the optional `@effect/sql-d1` peer and apply the packaged D1 migration before opening a store.

  ```ts
  import * as D1LiveImageStore from "@effect-vfs/persistence/D1LiveImageStore"
  import * as D1Client from "@effect/sql-d1/D1Client"
  import { ByteSize, Layer } from "effect"

  const store = (db: D1Client.D1ClientConfig["db"]) =>
    D1LiveImageStore.layer({
      key: "workspace-123",
      maxImageBytes: ByteSize.kibibytes(512)
    }).pipe(Layer.provide(D1Client.layer({ db })))
  ```

  Keep one active owner per store key. Stores with distinct keys can share a client that serves requests from the primary. Drain each store’s pending writes before handoff. D1 caps images at 1 MiB and reports the `memory-only` guarantee.

- [#394](https://github.com/lloydrichards/effect-virtual-fs/pull/394) [`5aba3d6`](https://github.com/lloydrichards/effect-virtual-fs/commit/5aba3d6fc0ac1473b23b7e117af9eb612a50be5b) Thanks [@lloydrichards](https://github.com/lloydrichards)! - R2 live-image stores enforce `maxImageBytes` while reading through the S3 adapter.

  If you supply a custom R2 transport, implement the optional `readBounded(key, maxImageBytes)` operation to enforce the limit during the read.

- [#405](https://github.com/lloydrichards/effect-virtual-fs/pull/405) [`e9d83d5`](https://github.com/lloydrichards/effect-virtual-fs/commit/e9d83d5836b06223a2582e94f2e0feb1f38eabe8) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Use R2 live-image storage with a custom client without loading the AWS SDK. Import `layer` and `Client` from `@effect-vfs/persistence/R2Store` to configure the store.

  If you use the AWS SDK, import `fromS3` from `@effect-vfs/persistence/R2S3Transport` and call `fromS3(s3, bucket)`. The existing `R2LiveImageStore` entry point still exports both the store and adapter.

- [#346](https://github.com/lloydrichards/effect-virtual-fs/pull/346) [`050dc12`](https://github.com/lloydrichards/effect-virtual-fs/commit/050dc129753bd10b40aae3e9e9143361b7ddd2a5) Thanks [@lloydrichards](https://github.com/lloydrichards)! - R2 live-image stores now take their client through an Effect layer. If you currently set `Options.client`, provide the client as a service when you build the store.

  ```ts
  import * as R2Store from "@effect-vfs/persistence/R2Store"
  import { ByteSize, Layer } from "effect"

  const store = (client: R2Store.R2Client) =>
    R2Store.layer({
      key: "workspace-123",
      maxImageBytes: ByteSize.mebibytes(4)
    }).pipe(Layer.provide(Layer.succeed(R2Store.Client, client)))
  ```

  The application owns the client. SQLite's supplied-client API is unchanged.

  SQLite and R2 live-image stores now reject concurrent initialization, freeze after uncertain or cancelled writes, and return `InvalidArgument` for oversized initial input ([#238](https://github.com/lloydrichards/effect-virtual-fs/issues/238)).

- [#349](https://github.com/lloydrichards/effect-virtual-fs/pull/349) [`808b765`](https://github.com/lloydrichards/effect-virtual-fs/commit/808b765099fb748fe071a60a7a18d3bc690ed983) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Store live filesystem images in PostgreSQL with an Effect PostgreSQL client.

  Install the optional `@effect/sql-pg` peer and run the packaged PostgreSQL migration before opening a store.

  ```ts
  import * as PgLiveImageStore from "@effect-vfs/persistence/PgLiveImageStore"
  import * as PgClient from "@effect/sql-pg/PgClient"
  import { ByteSize, Layer, Redacted } from "effect"

  const Client = PgClient.layerFrom(PgClient.makeClient({
    url: Redacted.make("postgresql://localhost/app"),
    multiplex: false
  }))
  const store = PgLiveImageStore.layer({
    key: "workspace-123",
    maxImageBytes: ByteSize.mebibytes(4)
  }).pipe(Layer.provide(Client))
  ```

  Reserve one single-connection client for each store. Set its receive budget to at least `max(16 MiB, maxImageBytes + 90 bytes)`. Close the store and its client before reopening the store. PostgreSQL reports the `memory-only` guarantee, which is below the durability required for writable NFS.

### Patch Changes

- [#373](https://github.com/lloydrichards/effect-virtual-fs/pull/373) [`f488c2f`](https://github.com/lloydrichards/effect-virtual-fs/commit/f488c2f9d0d3ca361ef32544f1b19e83dc526bd1) Thanks [@lloydrichards](https://github.com/lloydrichards)! - SQLite checkpoints preserve leading byte order marks in names.

- [#375](https://github.com/lloydrichards/effect-virtual-fs/pull/375) [`f65a9cd`](https://github.com/lloydrichards/effect-virtual-fs/commit/f65a9cd36db91539ef8e2e33b0fc78fbe0e286be) Thanks [@lloydrichards](https://github.com/lloydrichards)! - R2 live-image stores drain pending requests before closing so writes finish before ownership handoff.
- Updated dependencies [[`d71a8ba`](https://github.com/lloydrichards/effect-virtual-fs/commit/d71a8ba58464afbba59f68e54fcd68c9bda81bcf), [`dd9989d`](https://github.com/lloydrichards/effect-virtual-fs/commit/dd9989d1e69e53ef1f9b532168328828896acf6d), [`bf8f297`](https://github.com/lloydrichards/effect-virtual-fs/commit/bf8f29740412bfd42c793e8c1d73ad87c3d8c9fb)]:
  - @effect-vfs/core@0.12.0

## 0.11.1

### Patch Changes

- [#329](https://github.com/lloydrichards/effect-virtual-fs/pull/329) [`a5e56c9`](https://github.com/lloydrichards/effect-virtual-fs/commit/a5e56c9d76e2c27e46d8e224911dbe0d9d63e9a8) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Preserve `OutcomeUnknown` during shutdown when persistent SQLite I/O errors prevent a frozen live image store from releasing its exclusive lock.
- Updated dependencies [[`54d49ca`](https://github.com/lloydrichards/effect-virtual-fs/commit/54d49ca695f057b330b5522411d0c966f0052330), [`204e49c`](https://github.com/lloydrichards/effect-virtual-fs/commit/204e49c485ef90d1223cc5efe71c7456ace51a3f), [`758af16`](https://github.com/lloydrichards/effect-virtual-fs/commit/758af1616ea55623a3f37fdca13098d494496e6b), [`ce0e9f4`](https://github.com/lloydrichards/effect-virtual-fs/commit/ce0e9f4396628e5887614fc5de167739eb417a43), [`aadb459`](https://github.com/lloydrichards/effect-virtual-fs/commit/aadb4591ccb5173e262d68dca23a5c7af24f8633), [`f8a26b3`](https://github.com/lloydrichards/effect-virtual-fs/commit/f8a26b3fb1b8696c2fce2a9d1c06d042e89fb42a), [`8fcc724`](https://github.com/lloydrichards/effect-virtual-fs/commit/8fcc7249bcb09e3e0e4eeb65ebc648a40f190b8f)]:
  - @effect-vfs/core@0.11.1

## 0.11.0

### Minor Changes

- [#326](https://github.com/lloydrichards/effect-virtual-fs/pull/326) [`d29c273`](https://github.com/lloydrichards/effect-virtual-fs/commit/d29c273929be4c8be69633156319ad5be45b1b0f) Thanks [@wikirik-agent](https://github.com/wikirik-agent)! - Require Effect `~4.1.4`. Core, memory and NFS replace `Crypto` requirements with `Digest` and `SecureRandom`; persistence stores require `Digest`. Existing `NodeCrypto.layer` and `BunCrypto.layer` wiring continues to work.

  The memory filesystem and testing decorator now expose `readDirectoryEntries`.

### Patch Changes

- Updated dependencies [[`d29c273`](https://github.com/lloydrichards/effect-virtual-fs/commit/d29c273929be4c8be69633156319ad5be45b1b0f)]:
  - @effect-vfs/core@0.11.0

## 0.10.0

### Minor Changes

- [`97d7ae2`](https://github.com/lloydrichards/effect-virtual-fs/commit/97d7ae293d70c800f1fca47db036458b88c82aaa) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Require Effect 4.0.5 and support positioned reads, final-component `noFollow`, watch readiness, and permission-aware access checks.

  Explicit read positions accept nonnegative signed-64-bit bigint offsets, including EOF beyond Number.MAX_SAFE_INTEGER, without moving the cursor. Globbing propagates closed-caller and handle failures rather than returning an empty result. Denied link probes propagate without enabling globstar descent.

  Metadata device, inode, and link-count fields now use bigint. Keep these values as bigint when comparing identities, for example `info.dev === 0n`.

  Globbing now matches Unicode characters and absolute patterns, returns depth-first results, prunes exclusions before reading directories, and skips unreadable directories reached through wildcards. Named unreadable directories still fail. Directory reads may update access times. Sort returned paths explicitly when global ordering is required.

  Crypto provider failures are defects. Filesystem and storage I/O failures retain their domain errors. Continue providing the matching runtime `Crypto` layer; the unreleased service split remains deferred.

- [`724d317`](https://github.com/lloydrichards/effect-virtual-fs/commit/724d317a1108f7df38d12b490c2dbbdf76559dbe) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Selected core, memory, and persistence APIs now support data-first and data-last calls, including snapshot construction and deltas, transfer sources and sinks, filesystem bindings, and S3 adapter construction. Fixed-argument caller mutations and file-handle `pwrite` and `seek` also support both call styles.

  For example:

  ```ts
  const report = snapshotEffect.pipe(Effect.flatMap(Search.glob(query)))
  const volume = entries.pipe(TreeTransfer.toVolume({ owner: true }))
  const write = pathEffect.pipe(Effect.flatMap(caller.writeFile(bytes, options)))
  ```

### Patch Changes

- [`730c02b`](https://github.com/lloydrichards/effect-virtual-fs/commit/730c02b1777c91c66b8a9441bbf1b47529fd8171) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reject null caller options and preserve admission and availability errors before validating reference keys.

  Live-image providers may return `{ _tag: "Rejected", cause }` when no storage write was attempted. R2 and SQLite preserve pre-write hashing defects and allow retry without disabling the volume. Uncertain storage outcomes still disable access.

  Whole-file `Caller.writeFile` now returns the committed file's `ObjectReference`, including overwrites and no-op writes. Callers that ignore the result continue to work. Copy cleanup uses this identity without looking the path up again, preserving concurrent replacements. Copy also preserves empty symlink targets and restores directory modes when handle acquisition fails.

  ```ts
  const reference = yield * caller.writeFile("/file", bytes, { access: "write", create: "exclusive" })
  ```

- [#325](https://github.com/lloydrichards/effect-virtual-fs/pull/325) [`e9ccff1`](https://github.com/lloydrichards/effect-virtual-fs/commit/e9ccff1798bc384ac001f8d120e227929f2629a3) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Qualify the filesystem packages against Effect 4.0.7 and update the persistence package's S3 client. Restrict Effect peers to the compatible 4.0 patch line while the newer crypto API requires a separate migration.

  Implement Effect's new `lstat` method in the memory adapter and its testing decorator.

  Follow Effect's updated finalizer failure semantics: when transfer or copy cleanup fails, the original failure remains in the cause as a defect alongside the cleanup defect. Failures without a cleanup defect remain typed failures.
- Updated dependencies [[`3e205c4`](https://github.com/lloydrichards/effect-virtual-fs/commit/3e205c43672c2964b1bff930ca68051cbfb4a0d2), [`97d7ae2`](https://github.com/lloydrichards/effect-virtual-fs/commit/97d7ae293d70c800f1fca47db036458b88c82aaa), [`893381c`](https://github.com/lloydrichards/effect-virtual-fs/commit/893381c8df0a9decd25ac019357e76b50cebac35), [`730c02b`](https://github.com/lloydrichards/effect-virtual-fs/commit/730c02b1777c91c66b8a9441bbf1b47529fd8171), [`e9ccff1`](https://github.com/lloydrichards/effect-virtual-fs/commit/e9ccff1798bc384ac001f8d120e227929f2629a3), [`724d317`](https://github.com/lloydrichards/effect-virtual-fs/commit/724d317a1108f7df38d12b490c2dbbdf76559dbe)]:
  - @effect-vfs/core@0.10.0

## 0.9.0

### Patch Changes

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

- [#288](https://github.com/lloydrichards/effect-virtual-fs/pull/288) [`a1c7840`](https://github.com/lloydrichards/effect-virtual-fs/commit/a1c784077ca27bbbfed0b06ce3a71ab05c504c9e) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Stop creating tracing spans in package operations. Applications can add spans around the operations they want to trace.
- Updated dependencies [[`50d5587`](https://github.com/lloydrichards/effect-virtual-fs/commit/50d55877bfc4fc250d8d753cddf927218b39a3f7), [`b88efde`](https://github.com/lloydrichards/effect-virtual-fs/commit/b88efde0a818853a3575ca1d2c32e8c75fff5f4f), [`2fd33e4`](https://github.com/lloydrichards/effect-virtual-fs/commit/2fd33e458b1020ec8ac4f5123bbafafd234e7fa5), [`a1c7840`](https://github.com/lloydrichards/effect-virtual-fs/commit/a1c784077ca27bbbfed0b06ce3a71ab05c504c9e), [`ee57e86`](https://github.com/lloydrichards/effect-virtual-fs/commit/ee57e86544142324d9ad88179e2fe939580790e8)]:
  - @effect-vfs/core@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [[`d861a32`](https://github.com/lloydrichards/effect-virtual-fs/commit/d861a3202dae7b297559a5de4729f8a7191ee18d), [`33beb85`](https://github.com/lloydrichards/effect-virtual-fs/commit/33beb859f47965971b4275d93b6e2dd19c7e5ad6), [`7b8d32c`](https://github.com/lloydrichards/effect-virtual-fs/commit/7b8d32c2c85601159abf5544fa8cb2e4bbdbf4d6), [`c9c1678`](https://github.com/lloydrichards/effect-virtual-fs/commit/c9c167890271e21587ff3ab60f8d34f978d46f51), [`8c410e7`](https://github.com/lloydrichards/effect-virtual-fs/commit/8c410e7877cf81f0fa1713d7eece13a9dd0caa0d)]:
  - @effect-vfs/core@0.8.0

## 0.7.1

### Patch Changes

- [#247](https://github.com/lloydrichards/effect-virtual-fs/pull/247) [`7beaeab`](https://github.com/lloydrichards/effect-virtual-fs/commit/7beaeabc3b003076bb3f208d1a387fc82eca3030) Thanks [@lloydrichards](https://github.com/lloydrichards)! - The packages now require stable Effect `^4.0.0` instead of `4.0.0-rc.117`. Update Effect and any platform or SQLite driver packages to `4.0.0` together. SQL consumers now import `SqlClient` from `effect/sql/SqlClient`.
- Updated dependencies [[`7beaeab`](https://github.com/lloydrichards/effect-virtual-fs/commit/7beaeabc3b003076bb3f208d1a387fc82eca3030)]:
  - @effect-vfs/core@0.7.1

## 0.7.0

### Patch Changes

- Updated dependencies [[`68613c2`](https://github.com/lloydrichards/effect-virtual-fs/commit/68613c2704de6b238bad4306088f7f0727e561e3)]:
  - @effect-vfs/core@0.7.0

## 0.6.0

### Minor Changes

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

- [#219](https://github.com/lloydrichards/effect-virtual-fs/pull/219) [`fee1d21`](https://github.com/lloydrichards/effect-virtual-fs/commit/fee1d21dbc9cc0b2fed5a71dbd2ba7bbdf16f1d5) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Persistence errors now name the full entry point in `operation`, such as `CheckpointStore.load` instead of `load`. Update comparisons against `CheckpointError.operation` and `VfsError.operation`:

  ```ts
  // Before
  error.operation === "load"

  // After
  error.operation === "CheckpointStore.load"
  ```

  The live stores use names such as `SqliteLiveImageStore.loadOrCreate` and `R2LiveImageStore.loadOrCreate` instead of a bare store name.

### Patch Changes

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

- [#230](https://github.com/lloydrichards/effect-virtual-fs/pull/230) [`7e55719`](https://github.com/lloydrichards/effect-virtual-fs/commit/7e55719806017f42b4eb8cbd3b71630ae7b6e3ad) Thanks [@lloydrichards](https://github.com/lloydrichards)! - A late live-store commit no longer unfreezes a store that another commit froze.
- Updated dependencies [[`ed86941`](https://github.com/lloydrichards/effect-virtual-fs/commit/ed869410b0fddee9b74f981003614bde5688ba36), [`ee41936`](https://github.com/lloydrichards/effect-virtual-fs/commit/ee419360725c0d5ff8313c4f8e4544263b6b927c), [`967878b`](https://github.com/lloydrichards/effect-virtual-fs/commit/967878bd34e4e3d018c69d271108ff9cb7f5ef68), [`7e55719`](https://github.com/lloydrichards/effect-virtual-fs/commit/7e55719806017f42b4eb8cbd3b71630ae7b6e3ad), [`649dfbe`](https://github.com/lloydrichards/effect-virtual-fs/commit/649dfbea39e5c683ae1e1430775f18bbec60f815), [`1004c17`](https://github.com/lloydrichards/effect-virtual-fs/commit/1004c176e0fa5eeae1f31dab30e9fcfa43c7a868), [`730ce13`](https://github.com/lloydrichards/effect-virtual-fs/commit/730ce13d3f5514f9069887478ee12d36aaeafc58), [`c75d5f0`](https://github.com/lloydrichards/effect-virtual-fs/commit/c75d5f0693cd47aac6de183a59c296885ef93aec), [`c9ff94a`](https://github.com/lloydrichards/effect-virtual-fs/commit/c9ff94ab8edc5a75c60eac00aa6c9371b953face), [`0362a15`](https://github.com/lloydrichards/effect-virtual-fs/commit/0362a157405a9db3d8f13f555e300222167e356d), [`60e4a61`](https://github.com/lloydrichards/effect-virtual-fs/commit/60e4a6151704a81ca35b1c0cce13b5ddb70c3331), [`1585192`](https://github.com/lloydrichards/effect-virtual-fs/commit/15851928691c633845161471b2f6dab8f792d761), [`06a9086`](https://github.com/lloydrichards/effect-virtual-fs/commit/06a90860558f8231c5f9426ff212dad861d08d04), [`bfff016`](https://github.com/lloydrichards/effect-virtual-fs/commit/bfff016dc75b22473aa022455decc87f1c9887c2), [`c9cce23`](https://github.com/lloydrichards/effect-virtual-fs/commit/c9cce232b55f9bf24745a133527ba562afbc5743), [`7a47c57`](https://github.com/lloydrichards/effect-virtual-fs/commit/7a47c571ee15d00db71f78164d1994e5344b65df), [`45deedb`](https://github.com/lloydrichards/effect-virtual-fs/commit/45deedb3ff694ebd2c7037e85973030b634170dc), [`7e55719`](https://github.com/lloydrichards/effect-virtual-fs/commit/7e55719806017f42b4eb8cbd3b71630ae7b6e3ad)]:
  - @effect-vfs/core@0.6.0

## 0.5.0

### Minor Changes

- [`1be5c58`](https://github.com/lloydrichards/effect-virtual-fs/commit/1be5c589a430ea99646544e1af03be64b513e3c0) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Add an experimental R2 live image store for single-owner volumes, with conditional whole-image commits and restart validation.

### Patch Changes

- Updated dependencies [[`5750a62`](https://github.com/lloydrichards/effect-virtual-fs/commit/5750a621a08cfa2785b1c8818f2a1576187ba5e1)]:
  - @effect-vfs/core@0.5.0

## 0.4.0

### Minor Changes

- [#130](https://github.com/lloydrichards/effect-virtual-fs/pull/130) [`cd40df5`](https://github.com/lloydrichards/effect-virtual-fs/commit/cd40df5027a9b822093e7f79655caa8234b890e2) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Add a provider-neutral SQLite live-image Layer for bounded volumes. Applications supply the SQLite client and Effect platform services. Reopening after a process restart retains acknowledged file contents, names, hard links, and volume identity. Applications can supply `syncDatabaseDirectory` to sync the verified database parent during startup. The provider has not yet been qualified for operating-system crashes or power loss.

### Patch Changes

- [#141](https://github.com/lloydrichards/effect-virtual-fs/pull/141) [`e2524fd`](https://github.com/lloydrichards/effect-virtual-fs/commit/e2524fd14a81da454c45a99d285e1b66e89423cf) Thanks [@lloydrichards](https://github.com/lloydrichards)! - Reduce SQLite live-image temporary-file growth and document rollback-journal space requirements.
- Updated dependencies [[`34b912a`](https://github.com/lloydrichards/effect-virtual-fs/commit/34b912ad2f9a9aa55d4b3d76fdc4d1bc98540539), [`9acfa79`](https://github.com/lloydrichards/effect-virtual-fs/commit/9acfa796e0a76686b91fcfb045ac5b5426ba337b), [`49313a0`](https://github.com/lloydrichards/effect-virtual-fs/commit/49313a0ddc0b5fca4d4d850f4ded4e1439435938), [`a1f3e76`](https://github.com/lloydrichards/effect-virtual-fs/commit/a1f3e76f3689b2095f4efb36ac0406da227b56bc), [`77daba8`](https://github.com/lloydrichards/effect-virtual-fs/commit/77daba8ed9cbc0c99e19beace63120834d1bba0e), [`f54cccc`](https://github.com/lloydrichards/effect-virtual-fs/commit/f54cccc7dd0fd581b86e568fda155f90b5a08842), [`ced5052`](https://github.com/lloydrichards/effect-virtual-fs/commit/ced5052b374a8b1235cc32826e408404ee0f296c), [`62e04d2`](https://github.com/lloydrichards/effect-virtual-fs/commit/62e04d27f813e98fa090df2c80822242bbd0c005)]:
  - @effect-vfs/core@0.4.0

## 0.3.1

### Patch Changes

- [#89](https://github.com/lloydrichards/effect-virtual-fs/pull/89) [`a533d31`](https://github.com/lloydrichards/effect-virtual-fs/commit/a533d3160c7d3c11941d16b998bb692cf9a759d6) Thanks [@lloydrichards](https://github.com/lloydrichards)! - The public API now carries compiled `@example` blocks, and the docs build executes them and asserts their printed output, so a snippet cannot drift from what the code actually does
- Updated dependencies [[`a533d31`](https://github.com/lloydrichards/effect-virtual-fs/commit/a533d3160c7d3c11941d16b998bb692cf9a759d6), [`3888ff3`](https://github.com/lloydrichards/effect-virtual-fs/commit/3888ff389f721f0cf6df7ffb080e5a719adee6b4), [`097ba94`](https://github.com/lloydrichards/effect-virtual-fs/commit/097ba948194efa164b98bf33ae923941e31c8933), [`3e7a58b`](https://github.com/lloydrichards/effect-virtual-fs/commit/3e7a58be83691603d8787c5fafe784937af02536), [`49c9990`](https://github.com/lloydrichards/effect-virtual-fs/commit/49c99900669e74a8f139e6628b09237a8c8775b8)]:
  - @effect-vfs/core@0.3.1

## 0.3.0

### Patch Changes

- Updated dependencies [[`ca776e0`](https://github.com/lloydrichards/effect-virtual-fs/commit/ca776e0501a1ffe47989b05f64431eba97ca4d76), [`3dd7516`](https://github.com/lloydrichards/effect-virtual-fs/commit/3dd75165544e93e2898b6a25c3735e29465865df), [`111a8c4`](https://github.com/lloydrichards/effect-virtual-fs/commit/111a8c4035252c81eec392a534e8dcfc7b84dbe1), [`133cd1c`](https://github.com/lloydrichards/effect-virtual-fs/commit/133cd1ca6d99da5c8f4bdab391a34a5d32e9b5df)]:
  - @effect-vfs/core@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [[`fdd20a8`](https://github.com/lloydrichards/effect-virtual-fs/commit/fdd20a815ca0a35c4c07eaa4678be8e9300c4d04), [`5b54bcb`](https://github.com/lloydrichards/effect-virtual-fs/commit/5b54bcb375d6391c808a096820b3d0f879d255b8)]:
  - @effect-vfs/core@0.2.0

## 0.1.0

### Patch Changes

- Updated dependencies [[`68d4902`](https://github.com/lloydrichards/effect-virtual-fs/commit/68d4902658ae2c95647216a829475269213a4473)]:
  - @effect-vfs/core@0.1.0
