---
"@effect-vfs/memory": minor
---

`fs.glob` now accepts ordered path filters. Move exclusions from the old `exclude` option into the pattern list. For example, `fs.glob(["**/*.ts", "!**/*.test.ts"], { root })` skips test files. To include hidden entries, use `fs.glob(PathFilter.select("**/*.ts", { dot: true }), { root })`.

Directory-only patterns such as `**/` skip symlinks to directories. A `..` segment now causes a defect. Set `root` to a common parent and match from there.

A single glob can now traverse sibling directories on an idle volume with `maxPendingOperations: 1`.

pr: #481
