---
"@effect-vfs/memory": patch
---

Removing a nonempty directory without `recursive: true` now fails with `DirectoryNotEmpty`. Update error handlers that previously matched `Unknown` for this case.

pr: #481
