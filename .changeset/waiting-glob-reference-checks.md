---
"@effect-vfs/core": minor
---

Use the optional `caller.stat.references(refs)` method to read metadata for several object references in input order. A queued writer can run between checks, so later results can reflect its changes.

pr: #484
