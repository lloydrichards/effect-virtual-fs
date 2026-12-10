---
type: Architecture
title: Package feature map
description: Shows which packages own each filesystem feature and which capabilities those features use.
status: stable
tags: [architecture, packages, features, mermaid]
sources:
  - id: effect-preview-readme
    resource: ../../packages/effect-preview/README.md
    title: effect-preview package overview
  - id: core-readme
    resource: ../../packages/core/README.md
    title: core package overview
  - id: overlay-merge
    resource: ../../packages/core/src/VirtualFileSystem.ts
    title: Overlay capture and merge operations
  - id: memory-readme
    resource: ../../packages/memory/README.md
    title: memory package overview
  - id: node-readme
    resource: ../../packages/node/README.md
    title: node package overview
  - id: persistence-readme
    resource: ../../packages/persistence/README.md
    title: persistence package overview
  - id: nfs-readme
    resource: ../../packages/nfs/README.md
    title: nfs package overview
  - id: preview-manifest
    resource: ../../packages/effect-preview/upstream/manifest.json
    title: Pinned upstream preview revision
  - id: live-volume
    resource: ../../packages/core/src/LiveVolume.ts
    title: Scoped live-volume opening and keyed registry
  - id: live-protocol
    resource: ../../packages/persistence/src/internal/liveImageProtocol.ts
    title: Shared ownership and image-validation protocol
  - id: pg-store
    resource: ../../packages/persistence/src/PgLiveImageStore.ts
    title: Supplied PostgreSQL client and dedicated session requirement
  - id: d1-store
    resource: ../../packages/persistence/src/D1LiveImageStore.ts
    title: Primary D1 client and per-owner statement drainage
  - resource: ../../packages/core/src/SynchronousAdapter.ts
    title: Synchronous volume binding
  - resource: ../../packages/memory/src/TreeTransfer.ts
    title: Tree transfer sources and sinks
  - resource: ../../packages/nfs/src/NfsServer.ts
    title: Export modes, identity options, and durability checks
  - resource: ../../packages/persistence/src/R2Store.ts
    title: R2 client service and live-image store
generated: { by: codex/okf, at: "2026-12-11T00:12:29+01:00" }
---

# Package feature map

The arrows point from a package or capability to the features it supports. The [package dependency model](package-dependency-model.md "refines") lists the corresponding imports.

## Package overview

```mermaid
flowchart LR
  accTitle: Package overview
  Preview["@effect-vfs/effect-preview<br/>Filesystem engine"] --> Core["@effect-vfs/core<br/>Volumes, callers and snapshots"]
  Core --> Memory["@effect-vfs/memory<br/>Effect FileSystem"]
  Core --> Node["@effect-vfs/node<br/>Node VirtualProvider"]
  Core --> Persistence["@effect-vfs/persistence<br/>Checkpoints and live images"]
  Core --> NFS["@effect-vfs/nfs<br/>NFSv4.1 exports"]
```

Core exposes the private preview engine through public volume and caller APIs. Applications can use core directly or add any of the four packages on the right.

## Detailed feature map

Each box names a feature or API. Follow an arrow from a capability to a feature that uses it. The enclosing group identifies the owner.

[Volumes and callers](#volumes-and-callers) · [Snapshots and overlays](#snapshots-and-overlays) · [Effect FileSystem and tree transfer](#effect-filesystem-and-tree-transfer) · [Node filesystem access](#node-filesystem-access) · [Live-image storage](#live-image-storage) · [NFSv4.1 exports](#nfsv41-exports) · [Combined feature map](#combined-feature-map)

### Volumes and callers

```mermaid
flowchart LR
  accTitle: Volumes and callers
  subgraph Preview["@effect-vfs/effect-preview"]
    Owner["Volume owner"]
    Auth["Caller authorization"]
    Owner --> Auth
  end
  subgraph Core["@effect-vfs/core"]
    Volume["Shared volume"]
    Caller["Caller"]
    Files["Files, directories and links"]
    Handles["Scoped file handles"]
    Watches["Watch streams"]
    Fixtures["fromFixture"]
    Testing["Testing.layer"]
    Volume --> Caller
    Caller --> Files
    Caller --> Handles
    Volume --> Watches
    Volume --> Snapshot["Portable snapshot"]
    Caller --> Watches
    Fixtures --> Volume
    Volume --> Testing
  end
  Owner --> Volume
  Auth --> Caller
```

The preview manages file bytes, checks permissions and revision conditions, and enforces resource limits. Core uses the engine to capture and restore state. A caller works with byte-preserving paths and can confine access to a directory. The volume can watch the whole filesystem, while a caller's watch respects its root. `Testing.layer` creates a volume and caller and can seed them from a fixture.

### Snapshots and overlays

```mermaid
flowchart LR
  accTitle: Snapshots and overlays
  subgraph Core["@effect-vfs/core"]
    Snapshot["Portable snapshot"] --> Restore["fromSnapshot"]
    Snapshot --> Codecs["Byte and stream codecs"]
    Snapshot --> Search["Glob and content search"]
    Snapshot --> Overlay["Overlay workspaces"]
    Snapshot --> Deltas["Snapshot deltas"]
    Deltas --> PathMerge["mergeSnapshotDeltas"]
    Overlay -->|captures| RenameMerge["mergeOverlayCaptures"]
    Snapshot -->|common base| RenameMerge
  end
  subgraph Persistence["@effect-vfs/persistence"]
    Checkpoint["CheckpointStore"]
  end
  Codecs --> Checkpoint
```

`volume.snapshot` captures the current namespace. `fromSnapshot` restores it into an independent volume. The codecs encode and decode snapshots as bytes or streams. `CheckpointStore` uses them to save and load named snapshots through a SQLite `SqlClient`.

`diffSnapshots` compares two snapshots and `applySnapshotDelta` applies the result to its base. `mergeSnapshotDeltas` merges two deltas against their common base by path. For rename-aware merges, `captureOverlayForMerge` records each overlay's final state and rename history.

### Effect FileSystem and tree transfer

```mermaid
flowchart LR
  accTitle: Effect FileSystem and tree transfer
  subgraph Core["@effect-vfs/core"]
    Caller["Caller"]
    Snapshot["Portable snapshot"]
  end
  subgraph AdapterPackage["@effect-vfs/memory · adapter"]
    Adapter["MemoryFileSystem"]
  end
  subgraph Utilities["@effect-vfs/memory · utilities"]
    Transfer["TreeTransfer"]
    Testing["FileSystemTesting"]
  end
  subgraph Effect["Effect"]
    FS["FileSystem"]
  end
  Caller --> Adapter
  Adapter -->|provides| FS
  Caller --> Transfer
  Snapshot --> Transfer
  FS --> Transfer
  FS --> Testing
```

`MemoryFileSystem` provides Effect's `FileSystem` over a fresh volume, an existing volume, or a borrowed caller. `FileSystemTesting` wraps any Effect `FileSystem` to observe calls or inject failures. `TreeTransfer` reads from a caller, a snapshot, or a `FileSystem`. It writes to a caller or a `FileSystem`, or builds a new volume.

### Node filesystem access

```mermaid
flowchart LR
  accTitle: Node filesystem access
  subgraph Core["@effect-vfs/core"]
    Sync["Synchronous memory volume"] --> Bind["SynchronousAdapter"]
  end
  subgraph Node["@effect-vfs/node"]
    Provider["NodeVirtualProvider"]
  end
  subgraph Runtime["Node.js"]
    FS["Mounted node:fs"]
  end
  Bind --> Provider
  Provider --> FS
```

`NodeVirtualProvider.bind` uses `SynchronousAdapter.bind` to expose synchronous and promise APIs over the same memory volume. Applications can also mount the provider through the experimental `node:vfs` module. Node supplies mounted callbacks, file descriptors, streams, and module loading. See the [mounted Node contract](../contracts/node-mounted.md).

### Live-image storage

```mermaid
flowchart LR
  accTitle: Live-image storage
  subgraph Persistence["@effect-vfs/persistence"]
    SQLite["SqliteLiveImageStore"]
    Pg["PgLiveImageStore"]
    D1["D1LiveImageStore"]
    R2["R2Store"]
  end
  subgraph Core["@effect-vfs/core"]
    Store["LiveImageStore"] --> Open["LiveVolume.open"]
    Open --> Registry["Keyed volume registry"]
  end
  SQLite --> Store
  Pg --> Store
  D1 --> Store
  R2 --> Store
```

Each backend supplies the same core service. `LiveVolume.open` uses one backend to load a volume and commit each changed image before publishing the mutation. `LiveVolume.makeRegistry` shares the opened volume by key.

| Backend    | Application-supplied services                                            | Durability                                                                         |
| ---------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| SQLite     | Dedicated SQLite `SqlClient`, `FileSystem`, and `Path`                   | `memory-only`                                                                      |
| PostgreSQL | Dedicated single-connection `PgClient`                                   | `memory-only`                                                                      |
| D1         | Primary-serving `D1Client`                                               | `memory-only`                                                                      |
| R2         | `R2Store.Client` with an application transport or `R2S3Transport.fromS3` | `memory-only` by default. A qualified deployment can assert `survives-power-loss`. |

All four stores also use Effect's `Digest` service for image validation. D1 caps images at 1 MiB and still needs hosted Cloudflare qualification.

### NFSv4.1 exports

```mermaid
flowchart LR
  accTitle: NFSv4.1 exports
  subgraph Effect["Effect"]
    Socket["SocketServer"]
  end
  subgraph App["Application"]
    Network["Peer resolver and identity policy"]
  end
  subgraph Core["@effect-vfs/core"]
    Volume["Shared volume"]
    Durability["Power-loss durability"]
  end
  subgraph NFS["@effect-vfs/nfs"]
    Server["NfsServer"]
    Local["Local read-only export"]
    Remote["Networked export"]
    Writable["Writable export"]
    Server --> Local
    Server --> Remote
    Remote --> Writable
  end
  Volume --> Server
  Socket --> Server
  Network --> Remote
  Durability --> Writable
```

Each server exports one volume. In the local preview profile, a supplied caller serves reads over loopback TCP or a UNIX socket. Networked exports are experimental and read-only by default. A writable server accepts one mapped identity. It requires one gateway per image and a volume that reports at least `survives-power-loss`.

## Merge boundaries

Core owns the [rename-aware merge](../research/overlay-rename-merge.md). Its input is two process-local overlay captures and their common base. It returns a standard delta and one conflict per decision. The caller can apply the delta with the existing snapshot API. The [Code Mode example](codemode-example.md) uses the API for release handoffs.

## Integration qualifications

All four live-image stores use the same ownership and image-validation protocol. Closing a PostgreSQL store releases its connection reservation. To replace the owner, close the old client and build a fresh composition. D1 and R2 clients can serve distinct image keys while each store keeps its own ownership state. D1 drains pending statements before handoff.

The registry shares owners by canonical key within one process. Applications coordinate ownership across processes and Workers. The [persistence ownership decision](../decisions/persistence-store-helpers.md "constrained by") covers clients, cancellation, and schemas. The [registry contract](../contracts/live-volume-registry.md "refined by") covers scope sharing and shutdown order.

The [system boundaries](system-boundaries.md "constrained by") describe responsibility ownership. The [implemented filesystem profile](../profiles/implemented-filesystem.md "refined by") records supported behavior and limits. The checked-in preview manifest identifies the upstream revision represented by the engine nodes.

## Combined feature map

Follow any arrow from a capability to the feature it supports. The shared volume connects storage to live access, and its portable snapshot connects that access to search, overlays, checkpoints, and tree transfer.

```mermaid
flowchart LR
  accTitle: Combined Effect VFS feature map
  accDescr: Features grouped by owner, from the preview engine and live-image stores through core volumes, callers, and snapshots to the Effect, Node.js, and NFS integrations.

  subgraph Preview["@effect-vfs/effect-preview"]
    Owner["Volume owner"] --> Auth["Caller authorization"]
  end
  subgraph Backends["@effect-vfs/persistence · live images"]
    SQLite["SqliteLiveImageStore"]
    Pg["PgLiveImageStore"]
    D1["D1LiveImageStore"]
    R2["R2Store"]
  end
  subgraph Storage["@effect-vfs/core · live images"]
    Store["LiveImageStore"] --> Open["LiveVolume.open"]
    Open --> Registry["Keyed volume registry"]
  end
  subgraph Access["@effect-vfs/core · live access"]
    Fixtures["fromFixture"] --> Volume["Shared volume"]
    Volume --> Testing["Testing.layer"]
    Volume --> Watches["Watch streams"]
    Volume --> Caller["Caller"]
    Caller --> Files["Files, directories and links"]
    Caller --> Handles["Scoped file handles"]
    Caller --> Watches
  end
  subgraph State["@effect-vfs/core · snapshots"]
    Snapshot["Portable snapshot"] --> Restore["fromSnapshot"]
    Snapshot --> Codecs["Byte and stream codecs"]
    Snapshot --> Search["Glob and content search"]
    Snapshot --> Overlay["Overlay workspaces"]
    Snapshot --> Deltas["Snapshot deltas"]
    Deltas --> PathMerge["mergeSnapshotDeltas"]
    Overlay -->|captures| RenameMerge["mergeOverlayCaptures"]
    Snapshot -->|common base| RenameMerge
  end
  subgraph Checkpoints["@effect-vfs/persistence · checkpoints"]
    Checkpoint["CheckpointStore"]
  end
  subgraph Memory["@effect-vfs/memory"]
    Adapter["MemoryFileSystem"]
    Transfer["TreeTransfer"]
    Faults["FileSystemTesting"]
  end
  subgraph SyncAccess["@effect-vfs/core · synchronous access"]
    Sync["Synchronous memory volume"] --> Bind["SynchronousAdapter"]
  end
  subgraph Node["@effect-vfs/node"]
    Provider["NodeVirtualProvider"]
  end
  subgraph Runtime["Node.js"]
    Mounted["Mounted node:fs"]
  end
  subgraph Effect["Effect"]
    FS["FileSystem"]
    Socket["SocketServer"]
  end
  subgraph App["Application"]
    Policy["Peer resolver and identity policy"]
  end
  subgraph Durability["@effect-vfs/core · volume durability"]
    Power["Power-loss durability"]
  end
  subgraph NFS["@effect-vfs/nfs"]
    Server["NfsServer"] --> Local["Local read-only export"]
    Server --> Remote["Networked export"]
    Remote --> Writable["Writable export"]
  end

  SQLite --> Store
  Pg --> Store
  D1 --> Store
  R2 --> Store
  Open --> Volume
  Owner --> Volume
  Auth --> Caller
  Volume --> Snapshot
  Codecs --> Checkpoint
  Caller --> Adapter
  Adapter -->|provides| FS
  Caller --> Transfer
  Snapshot --> Transfer
  FS --> Transfer
  FS --> Faults
  Owner --> Sync
  Bind --> Provider
  Provider --> Mounted
  Volume --> Server
  Socket --> Server
  Policy --> Remote
  R2 -->|qualified deployment| Power
  Power --> Writable
```
