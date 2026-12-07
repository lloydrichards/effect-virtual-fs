---
type: Contract
title: Tree transfer
description: Streams directory trees between callers, snapshots, and new volumes with bounded sources and policy-driven sinks.
status: stable
tags: [memory, transfer, interop]
sources:
  - id: design-issue
    resource: https://github.com/lloydrichards/effect-virtual-fs/issues/29
    title: Import and export directory trees design issue
  - id: public-api
    resource: ../../packages/memory/src/TreeTransfer.ts
    title: Public tree transfer API
  - id: engine
    resource: ../../packages/memory/src/internal/treeTransfer.ts
    title: Tree transfer sources and sinks
  - id: snapshot-entries
    resource: ../../packages/core/src/internal/image.ts
    title: Core's snapshot walk that fromSnapshot reads
  - id: host-adapter
    resource: ../../packages/memory/src/internal/treeTransferFileSystem.ts
    title: Effect FileSystem source and sink
  - id: behavior-tests
    resource: ../../packages/memory/test/TreeTransfer.test.ts
    title: Tree transfer behavior tests
  - id: fidelity-tests
    resource: ../../packages/memory/test/TreeTransfer.test.ts
    title: Required destination fidelity and metadata preservation regressions
  - id: cleanup-tests
    resource: ../../packages/memory/test/TreeTransfer.test.ts
    title: Transfer cancellation, root identity, cleanup failures, and restrictive directory modes
  - id: sink-engine
    resource: ../../packages/memory/src/internal/treeTransferEngine.ts
    title: Shared live sink lifecycle and directory finalization
  - id: host-tests
    resource: ../../packages/memory/test/TreeTransfer.test.ts
    title: Host filesystem round-trip tests
  - resource: ../../apps/virtual-build/src/packageTree.ts
    title: Package fixture excludes dependency names before transfer
generated: { by: codex/okf, at: "2026-12-07T20:18:00+00:00" }
---

# Tree transfer

`@effect-vfs/memory` exports `TreeTransfer`, a set of Effect `Stream` sources and `Sink` values that move a directory tree between filesystem capabilities. It is governed by the [tree transfer decision](../decisions/tree-transfer.md "implements").

## Entries

A transfer carries core fixture entries whose paths are rooted at the transfer root. The root itself is `/`, and its descendants follow it as absolute paths below `/`. A path stays a string while every component is UTF-8; otherwise it is a `BytePath`. Sources emit entries in pre-order with children sorted by name bytes, so parents always precede children and the order is deterministic. Entries carry the source's full metadata: owner, mode, and all four timestamps. Sinks decide which fields to apply.

A second name for an object already emitted becomes a `hardLink` entry that names the first path. Links to objects outside the transferred tree are emitted as ordinary entries.

## Sources

`fromCaller` reads through a live caller with that caller's permissions. It reaches the root and every entry below it by its path, never following a final link, so it holds no directory handle while it streams, it needs search permission on each directory above an entry, as a path lookup does, and it does not follow a directory renamed out of the tree. It reads each entry's metadata before its contents, so entries carry the source's original access time. The reads themselves refresh source access times under relatime, so only a read whose access time is due changes the source, and on a durable volume only such a read commits. `fromSnapshot` walks the snapshot's own value through core's `snapshotEntries`, resolving the root as a privileged caller at `/` would, so it restores no volume and never reads or changes the original volume. Its entries, their order and every limit's field match `fromCaller`, and both charge one budget; the snapshot already holds every listing and file, so `fromSnapshot` charges it entry by entry as each is emitted, and one directory past `maxEntries` is refused at the entry that overflows, after the entries before it, rather than when its listing is read.

Every source enforces a complete `TreeTransferLimits` policy: `maxEntries`, `maxBytes`, `maxFileBytes`, `maxDepth`, and `maxPathBytes`. Omission uses the frozen `default` preset; `constrained` is also provided. `maxEntries` counts every emitted entry including the root. `maxBytes` counts file contents and symbolic-link targets, as volume capacity does. `maxDepth` counts components below the root, and `maxPathBytes` measures the rooted entry path. Limits are checked while streaming, before the entry is emitted. `fromCaller` also checks a file's size before it is read, and fails a directory listing that would exceed `maxEntries` before any of its children are visited. Exceeding a limit fails `TransferError` with code `LimitExceeded` and the field name. A malformed policy fails `InvalidArgument`.

## Live sinks

`toCaller` writes entries under a destination path through a caller, with that caller's permissions. The first entry must be the root, every entry's parent must already have been written, and no path component may be empty, `.`, or `..`. Repeated stream paths fail `InvalidEntry` with field `path`, including paths whose first entry was skipped. Overwrite and skip policies never permit duplicates. Otherwise the sink fails `InvalidEntry`; an empty stream fails too, rather than reporting an empty copy.

`existing: "reject"`, the default, creates the destination root exclusively, so an existing destination fails `AlreadyExists` before anything is written. If the transfer stops before completing finalization, a scope finalizer removes the root it created, restoring owner access to each directory first, and only while the destination is still the object the sink created. Root creation and identity capture are one uninterruptible acquisition, so cancellation cannot strand a newly created root before cleanup owns it. FileSystem root files are opened exclusively and claimed through the open handle before their contents are written. Root metadata is applied after the claim. FileSystem root-file contents and live metadata remain interruptible after ownership capture; a caller root-file write is one atomic core operation. Child writes remain interruptible. Applying final directory modes and times is uninterruptible. An interruption requested during that finalization waits for it to finish; a fully finalized tree remains even when the fiber then reports interruption. If that cleanup fails, the failure joins the transfer's cause as a defect. Cooperative interruption acts at Effect boundaries; it cannot preempt an individual synchronous filesystem call. A crash leaves the partial tree in place. Watchers see the partial tree while the transfer runs.

`existing: "overwrite"` merges into existing directories and replaces existing files and symbolic links. A file replacement is one atomic write that can replace a final symbolic link. A file and directory clash, or an existing destination directory where a symbolic link is expected, fails. Destination symbolic links are never followed as directories. Overwrite never removes anything on failure, but directories it created get their final modes back, from children to parents. Locking a parent before its children would prevent an unprivileged sink from restoring descendant modes. Entries deleted from the source are never removed from the destination.

`times` selects which timestamps are applied: `"none"`, `"mtime"` (the default), or `"all"`. Permission bits are always applied. setuid, setgid, and sticky bits are applied only with `specialBits: true`. Directories are created with owner access and receive their exact mode and times after all their children are written, so read-only source directories can be copied by unprivileged callers. Final modes are exact and bypass the caller's umask, as file modes already do; a mode that is already exact is not reapplied. Owner fields are not applied.

The sink returns a `TransferReport` with the number of entries, files, and file bytes written, the skipped entries, and the number of degraded hard links. `toCaller` never skips or degrades. Exact caller and volume sinks retain shared symbolic-link identity, including chained aliases and dangling targets. Stored relative target bytes remain unchanged, so aliases in different parents resolve from their respective parents. FileSystem sinks deliberately use the degraded, retargeted behavior described below instead.

The cleanup tests exercise `toCaller` with unprivileged credentials and `toFileSystem` with memory and host filesystems. Deferred barriers stop transfers after a partial write while the source waits, and at a final directory mode change; tests await fiber completion before observing state. They cover interruption and timeout, restrictive-mode restoration, ownership capture and initial metadata failures, partial root-file writes, moved roots replaced by directories or symbolic links, a confined caller whose claimed root is moved outside its root, and typed removal failures that become defects alongside the original source failure or interruption. Root replacement checks cover replacement before cleanup begins, not every possible concurrent path-resolution race. Restoration in overwrite mode remains best-effort if a permission change itself fails.

When cleanup fails, Effect 4.1 retains the original source failure as a defect alongside the cleanup defect; it is no longer catchable as a typed failure. Interruption remains in the cause. Successful cleanup leaves ordinary source failures typed.

## Required fidelity

All sinks accept an optional `required: RequiredFidelity` in their existing options. Requirements reuse `SinkCapabilities` fields, plus the existing `times` and `specialBits` policy names. The check runs before destination setup or stream consumption. An impossible destination or option combination fails `TransferError` with code `UnsupportedFidelity` and the unmet `field`, even when this particular stream would not contain an affected entry. A malformed requirement fails `InvalidArgument` with field `required`. Omitting requirements keeps the existing transfer policies.

Requirements are minimum guarantees. Boolean `true` requires support; `false` and omission impose no constraint. Nanosecond precision meets a millisecond requirement. Exact hard links meet a best-effort requirement, while FileSystem always rejects required exact hard links, including when `unsupported: "skip"` is selected. Accepted best-effort transfers still report degraded hard links through `hardLinksDegraded`.

Capabilities do not enable policies. Required owner preservation needs both the volume capability and `owner: true`; live sinks reject it. Required special bits need `specialBits: true`. Requirements retain overwrite's merge policy: existing directory modes remain unchanged, while newly created or replaced entries receive the enabled mode policy. Required `times: "all"` needs that option on live sinks and is always supported by `toVolume`. On live sinks `"all"` selects access and modification times; change and birth times remain a separate volume-only guarantee. Required timestamp precision applies to selected times, so it rejects live `times: "none"`. Symlink metadata support covers the fields the destination declares and the enabled policies, including no-follow mode changes in `toCaller`.

```ts
const options: TreeTransfer.WriteOptions = {
  times: "all",
  required: {
    hardLinks: "exact",
    timestampPrecision: "nanosecond",
    times: "all"
  }
}
```

These requirements describe how a destination handles metadata supplied by the entry stream. They cannot recover fields a source omitted or prevent a source filter from dropping entries. A supplied access time is applied with `times: "all"` even when modification time is omitted. Preserving owner identifiers or metadata does not preserve Caller authority and does not create an execution sandbox.

## New volumes

`toVolume` collects the stream and builds a new volume through `fromFixture`. Nothing is visible unless every entry is accepted. The first entry must be the `/` directory, and entries follow the same placement rules as the live sinks: parents first, no repeated paths, and hard links after their targets. All four timestamps are kept. Owners are kept only with `owner: true`, and setuid, setgid, and sticky bits only with `specialBits: true`; otherwise entries are owned by uid and gid 0 and keep permission bits only. Volume options go in `volume`. The collected entries and the intermediate image are held in memory until the volume is built.

## Effect FileSystem adapter

`fromFileSystem` and `toFileSystem` adapt an application-provided Effect `FileSystem`, such as the host filesystem. That interface decodes names as UTF-8 strings, reports times in milliseconds, has no change time, and follows symbolic links in `stat`. Host paths use `/` separators.

The source classifies each entry with `lstat` and calls `readLink` only for symbolic links. It emits symbolic links without metadata, including dangling and looping links, and emits each hard-linked symbolic-link name as its own symbolic-link entry. A name containing the Unicode replacement character, and a FIFO, socket, device, or unknown entry, fails `UnrepresentableName` or `UnsupportedEntryType`. With `unsupported: "skip"` the source omits those entries and passes a `SkippedEntry` to `onSkip`, which logs a warning by default. Source skips reach only `onSkip`; the sink's report lists the entries the sink itself skipped. Failures from `lstat` or `readLink` propagate as `PlatformError`, even in skip mode. Previously, a child whose path could not be resolved and whose link probe also failed was treated as unsupported. Regular-file hard links are detected by device and inode when the host reports an inode number and a link count above one, and an identity is forgotten once every alias has been seen. Files are read in bounded chunks, so an oversized or growing file fails `maxFileBytes` without being read whole. A FIFO swapped in after its type is checked can still block the read.

The sink claims and cleans up its root as `toCaller` does, checking the root's device and inode before removing it. In overwrite mode it classifies an existing name as absent, a link, or a real entry before replacing it, and fails `DestinationConflict` rather than merge through a linked directory. Every file is written with an exclusive create, which never follows a link at the name, so a replacement is a removal followed by a new file: it is not atomic, and a failure between the two leaves the name absent. Files are created with the host umask and then receive their exact mode. The mode and time changes after creation still resolve the name, so a link swapped in by another process after creation is a remaining gap. Times are truncated to milliseconds, and owners, change and birth times, and link metadata are not written.

An allowed symbolic-link root is created as the last fallible operation in uninterruptible finalization. It has no descendants and needs no intermediate ownership claim; following `stat` would identify its target or fail for a dangling link. An interruption requested during that final create leaves the completed symlink in place.

Symbolic links are created after every other entry. With `escaping: "reject"`, the default, the sink first fails `EscapingSymlink` if any target is absolute or resolves outside the tree, following `..` and links within the tree up to 40 hops and matching link names case- and Unicode-insensitively; a symbolic-link root always escapes. After creating each link it also resolves the link on the host, through its deepest existing ancestor when it dangles, which catches host name folding and links that were already in the destination; a link that resolves outside is removed and the sink fails `EscapingSymlink`. `escaping: "allow"` skips the check. A non-UTF-8 path or target fails `UnrepresentableName`. Inside a claimed root an existing name can only come from host name folding, so it fails `NameCollision`. With `unsupported: "skip"` these entries, and descendants of skipped directories, are recorded in the report's `skipped` list instead. A hard link the host cannot create is written as an exclusive copy with the source file's mode and times; a name collision or missing target stays a failure. A hard link to a symbolic link becomes another link whose relative target is rewritten for its own directory. Both count in `hardLinksDegraded`.

`SinkCapabilities` declares what each destination preserves: `caller`, `volume`, and `fileSystem`.

## Composition

Exclusion, merging several sources, and progress use ordinary `Stream` operators on the entry stream. A filter that removes a directory must also remove its descendants, and a hard link whose first path was removed fails `InvalidEntry` at the sink. The virtual build fixture omits nested `node_modules` names from the supplied host directory listings before traversal. TreeTransfer assigns file contents to the first retained alias and charges limits only for the tree it sees.

## Exclusions

This contract does not cover owner preservation for live sinks, following symbolic links, escape checks for `toCaller`, mirror or delete semantics, a progress API, or platform path separators other than `/`.
