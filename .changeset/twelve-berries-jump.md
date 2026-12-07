---
"@effect-vfs/core": minor
"@effect-vfs/memory": minor
"@effect-vfs/nfs": minor
"@effect-vfs/node": minor
"@effect-vfs/persistence": minor
---

Require Effect 4.2.1 or a later 4.2 patch. Install the matching Effect SQL provider when using PostgreSQL or Cloudflare D1.

The memory filesystem accepts ordered path filters. For example, use `fs.glob(["**/*.ts", "!**/*.test.ts"], { root })` to exclude test files. Pass hidden-file options to `PathFilter.select`. Nonrecursive removal of a nonempty directory now reports `DirectoryNotEmpty`.
