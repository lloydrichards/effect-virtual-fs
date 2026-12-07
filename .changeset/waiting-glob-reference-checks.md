---
"@effect-vfs/core": minor
"@effect-vfs/memory": patch
---

Memory filesystem globs and typed directory listings check groups of entries faster on idle volumes. A waiting writer takes its turn between checks, so later entries reflect deletions and permission changes.

Core callers expose an optional `caller.stat.references(refs)` method that returns metadata in input order.
