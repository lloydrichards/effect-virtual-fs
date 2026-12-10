---
type: Project Profile
title: Deferred capabilities
description: Lists capabilities intentionally outside the current filesystem contract so future exploration is not mistaken for implemented support.
status: draft
tags: [profile, roadmap, deferred]
sources:
  - id: persistence-policy
    resource: ../decisions/persistence-store-helpers.md
    title: Adapter ownership and release qualification boundaries
generated: { by: codex/okf, at: "2026-12-11T00:00:04+01:00" }
---

# Deferred capabilities

The current profile does not include:

- FUSE mounts, Vim integration, and general-purpose host mounts beyond the documented NFS exports (Node also supports process-local mount routing);
- distributed or unattended writable NFS recovery, Kerberos-authenticated NFS (excluded by decision), and WebDAV or other network filesystem protocols;
- general-purpose live backing volumes, snapshot-delta rebase onto a different base, text-level merge of file contents, block-level copying, or changed-data budgets;
- host-directory synchronization beyond explicit [tree transfer](../contracts/tree-transfer.md "narrowed by") copies, such as mirroring, deletion propagation, or owner preservation;
- FIFOs, device files, filesystem sockets, or other special files;
- advisory locks in the core caller API or descriptor duplication (the NFS server owns its protocol locks);
- sparse allocation and copying only changed file blocks or ranges. [Overlay workspaces](../contracts/overlay-workspaces.md) already share unchanged file contents and copy on write at whole-file granularity;
- qualified local-device operating-system crash or power-loss durability for SQLite live writes, or host `fsync` semantics (the [durability and usage facts decision](../decisions/core/volume-durability-and-usage-facts.md "refined by") publishes the durability vocabulary; the R2 profile relies on Cloudflare's remote durable-write contract, while SQLite still reports `memory-only`);
- stronger durability or writable NFS qualification for PostgreSQL and D1, hosted D1 release qualification, and a Durable Object live-image provider or remote shared-workspace service;
- Node releases and loader configurations beyond the [pinned mounted qualification](../contracts/node-mounted.md "narrowed by"), plus arbitrary-byte Node routing;
- complete Node package resolution, dependency installation, or HMR inside the virtual build integration.

The profile ladder and individual decisions record which exclusions are deliberate and which remain under investigation. Active investigation may be represented separately as draft research, but it must not imply implementation or acceptance. Snapshot checkpoints provide explicit reconstruction, not live-write durability; dense zero-filled gaps provide filesystem behavior without sparse allocation.

See [system boundaries](../architecture/system-boundaries.md "constrained by") and the [bounded POSIX profile](bounded-posix.md "contrasts with") for the current supported boundary. The [NFS profile ladder](../decisions/nfs/nfs-profile-ladder.md "refined by") separates the read-only preview from the guarded experimental writable R2 profile and deferred stateful recovery.

Overlay [v1 scope is implemented](../contracts/overlay-workspaces.md "contrasts with"). [Overlay research](../research/overlay-filesystem.md "explored by") retains alternatives and deferred delta questions.

The [portable snapshot delta interface](../decisions/overlay/portable-snapshot-deltas.md "implemented by") is implemented by the [snapshot delta contract](../contracts/snapshot-deltas.md "refined by"). Its [representation research](../research/overlay-changes.md "explored by") now retains only future persistence, alternative encoding, rebase and profiling questions; the [merge decision](../decisions/overlay/snapshot-delta-merge.md "implemented by") covers path-level merging of two deltas from one base.

[Identity-rooted caller confinement](../contracts/confined-callers.md "contrasts with") is implemented, including borrowed FileSystem bindings. Shared hard-link contents are not independent tenant state.
