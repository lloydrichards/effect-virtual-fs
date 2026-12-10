---
"@effect-vfs/memory": patch
---

`fs.glob` and `fs.readDirectoryEntries` now batch metadata reads on idle volumes. Queued writes can run between checks, so a listing can observe a deletion or permission change.

pr: #484
