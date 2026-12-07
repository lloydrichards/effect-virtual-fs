import { BytePath, Testing, VfsError, VirtualFileSystem as Vfs } from "@effect-vfs/core"
import * as NodeCrypto from "@effect/platform-node-shared/NodeCrypto"
import { assert, describe, it } from "@effect/vitest"
import {
  Cause,
  Context,
  Deferred,
  Effect,
  Exit,
  Fiber,
  FileSystem,
  Function,
  Layer,
  Option,
  Path,
  PathFilter,
  Result,
  Scheduler,
  Schema,
  Scope,
  Stream
} from "effect"
import * as ByteSize from "effect/ByteSize"
import * as Digest from "effect/crypto/Digest"
import * as SecureRandom from "effect/crypto/SecureRandom"
import * as Hex from "effect/encoding/Hex"
import * as PlatformError from "effect/PlatformError"
import { TestClock } from "effect/testing"
import * as MemoryFileSystem from "../src/MemoryFileSystem.js"
import * as FileSystemTest from "./FileSystemTest.js"

const encoder = new TextEncoder()

const watchEvents = Effect.fnUntraced(function*(
  path: string,
  count: number,
  mutation: Effect.Effect<void, PlatformError.PlatformError>,
  options?: FileSystem.WatchOptions
) {
  const fs = yield* FileSystem.FileSystem

  const events = yield* fs.watch(path, options).pipe(
    Stream.take(count),
    Stream.runCollect,
    Effect.forkChild({ startImmediately: true })
  )

  yield* mutation

  return Array.from(yield* Fiber.join(events))
})

const memoryLayer = MemoryFileSystem.layer.pipe(Layer.provideMerge(NodeCrypto.layer))

FileSystemTest.suite("memory", memoryLayer)

it.layer(memoryLayer)("FileSystem (memory-specific)", (it) => {
  it.effect("should list bare names and their own kinds without following symbolic links", () =>
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      yield* fs.makeDirectory("/entries/directory", { recursive: true })
      yield* fs.writeFileString("/entries/file", "content")
      yield* fs.symlink("directory", "/entries/link")
      yield* fs.symlink("missing", "/entries/dangling")

      assert.sameDeepMembers(Array.from(yield* fs.readDirectoryEntries("/entries")), [
        { name: "dangling", type: "SymbolicLink" },
        { name: "directory", type: "Directory" },
        { name: "file", type: "File" },
        { name: "link", type: "SymbolicLink" }
      ])
    }))

  describe("POSIX filesystem profile", () => {
    it.effect("should accept the existing root when creating directories recursively", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem

        yield* fs.makeDirectory("/", { recursive: true })

        assert.strictEqual((yield* fs.stat("/")).type, "Directory")
      }))

    it.effect("should resolve normalized paths when they contain dot segments or repeated separators", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        yield* fs.makeDirectory("/paths/child", { recursive: true })
        yield* fs.writeFileString("/paths/parent.txt", "parent")
        yield* fs.writeFileString("/paths/child/./file.txt", "child")

        assert.strictEqual(
          yield* fs.realPath("/paths/child/../parent.txt"),
          "/paths/parent.txt"
        )
        assert.strictEqual(
          yield* fs.realPath("/paths//child//file.txt"),
          "/paths/child/file.txt"
        )
      }))

    it.effect("should operate on a final symbolic link itself when removing or renaming it", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        yield* fs.writeFileString("/target.txt", "target")
        yield* fs.symlink("target.txt", "/link.txt")

        yield* fs.rename("/link.txt", "/renamed-link.txt")
        assert.strictEqual(yield* fs.readLink("/renamed-link.txt"), "target.txt")
        assert.strictEqual(yield* fs.readFileString("/target.txt"), "target")

        yield* fs.remove("/renamed-link.txt")
        assert.strictEqual(yield* fs.readFileString("/target.txt"), "target")
      }))

    it.effect("should reject exclusive creation when a dangling symbolic link exists", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        yield* fs.symlink("missing.txt", "/dangling-link.txt")

        const result = yield* Effect.result(fs.writeFileString("/dangling-link.txt", "content", { flag: "wx" }))

        assert.isTrue(Result.isFailure(result))
        assert.strictEqual(yield* fs.readLink("/dangling-link.txt"), "missing.txt")
        assert.isFalse(yield* fs.exists("/missing.txt"))
      }))

    it.effect("should leave both names unchanged when renaming one hard link over another", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        yield* fs.writeFileString("/source.txt", "content")
        yield* fs.link("/source.txt", "/destination.txt")

        yield* fs.rename("/source.txt", "/destination.txt")

        assert.strictEqual(yield* fs.readFileString("/source.txt"), "content")
        assert.strictEqual(yield* fs.readFileString("/destination.txt"), "content")
      }))
  })

  it.effect("should isolate virtual volumes when each layer is fresh", () =>
    Effect.gen(function*() {
      const writeInFirstVolume = Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        yield* fs.writeFileString("/shared.txt", "shared")
        assert.strictEqual(yield* fs.readFileString("/shared.txt"), "shared")
      }).pipe(Effect.provide(Layer.fresh(memoryLayer)))

      yield* writeInFirstVolume

      const existsInFreshVolume = yield* Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem

        return yield* fs.exists("/shared.txt")
      }).pipe(Effect.provide(Layer.fresh(memoryLayer)))

      assert.isFalse(existsInFreshVolume)
    }))

  it.effect("should preserve both writes when separate handles append concurrently", () =>
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      const appendPath = "/concurrent-append.txt"
      yield* fs.writeFileString(appendPath, "")
      const first = yield* fs.open(appendPath, { flag: "a" })
      const second = yield* fs.open(appendPath, { flag: "a" })

      yield* Effect.all([
        first.writeAll(encoder.encode("A")),
        second.writeAll(encoder.encode("B"))
      ], { concurrency: "unbounded", discard: true })

      const contents = yield* fs.readFileString(appendPath)
      assert.isTrue(contents === "AB" || contents === "BA")
    }))

  it.effect("should allow one writer when exclusive creates race", () =>
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      const createPath = "/exclusive-create.txt"

      const creates = yield* Effect.all([
        fs.writeFileString(createPath, "first", { flag: "wx" }).pipe(Effect.result),
        fs.writeFileString(createPath, "second", { flag: "wx" }).pipe(Effect.result)
      ], { concurrency: "unbounded" })

      assert.strictEqual(creates.filter(Result.isSuccess).length, 1)
      assert.strictEqual(creates.filter(Result.isFailure).length, 1)
      assert.include(["first", "second"], yield* fs.readFileString(createPath))
    }))

  it.effect("should leave bytes unchanged when file-size mutations are invalid", () =>
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      const path = "/invalid-size.txt"
      yield* fs.writeFileString(path, "content")
      const file = yield* fs.open(path, { flag: "r+" })

      yield* file.seek(BigInt(Number.MAX_SAFE_INTEGER), "start")
      assert.isTrue(Result.isFailure(yield* Effect.result(file.writeAll(new Uint8Array([1])))))

      for (const size of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
        const result = yield* Effect.result(file.truncate(size))
        assert.isTrue(Result.isFailure(result))

        if (Result.isFailure(result)) {
          assert.strictEqual(result.failure.reason._tag, "BadArgument")
          assert.strictEqual(result.failure.reason.method, "truncate")
        }
      }

      assert.strictEqual(yield* fs.readFileString(path), "content")
    }))

  it.effect("should retain POSIX metadata when no virtual user identity is enforced", () =>
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      yield* TestClock.setTime(1_000)
      yield* fs.writeFileString("/metadata.txt", "content")
      yield* fs.chmod("/metadata.txt", 0o000)
      yield* fs.chown("/metadata.txt", 42, 84)
      yield* fs.utimes("/metadata.txt", 1, 2)

      const info = yield* fs.stat("/metadata.txt")
      assert.strictEqual(info.mode & 0o7777, 0o000)
      assert.strictEqual(Option.getOrThrow(info.uid), 42)
      assert.strictEqual(Option.getOrThrow(info.gid), 84)
      assert.strictEqual(Option.getOrThrow(info.atime).getTime(), 1_000)
      assert.strictEqual(Option.getOrThrow(info.mtime).getTime(), 2_000)

      yield* fs.access("/metadata.txt", { readable: true, writable: true })
    }))

  it.effect("should report a typed st_mode with zero dev and rdev when stat describes a memory file", () =>
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      yield* fs.makeDirectory("/typed")
      yield* fs.writeFileString("/typed/file", "content")
      yield* fs.chmod("/typed", 0o750)
      // A stat-style mode is accepted: its type bits are ignored, as Node does.
      yield* fs.chmod("/typed/file", 0o100640)

      const directory = yield* fs.stat("/typed")
      const file = yield* fs.stat("/typed/file")

      assert.strictEqual(directory.mode, 0o40750)
      assert.strictEqual(file.mode, 0o100640)

      for (const info of [directory, file]) {
        assert.strictEqual(info.dev, 0n)
        assert.deepStrictEqual(info.rdev, Option.some(0n))
      }
    }))

  it.effect("should skip directory symbolic links when globbing recursively", () =>
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      yield* fs.makeDirectory("/glob/real", { recursive: true })
      yield* fs.writeFileString("/glob/real/file.ts", "content")
      yield* fs.symlink("real", "/glob/linked")

      assert.deepStrictEqual(
        yield* fs.glob("**/*.ts", { root: "/glob" }),
        ["real/file.ts"]
      )
    }))

  for (const recursive of [undefined, false, true]) {
    it.effect(`should watch ${recursive === true ? "nested changes" : "only direct children"} when recursive is ${recursive}`, () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        const root = `/watch-recursive-${recursive}`
        yield* fs.makeDirectory(`${root}/child`, { recursive: true })

        const events = yield* watchEvents(
          root,
          recursive === true ? 2 : 1,
          Effect.gen(function*() {
            yield* fs.writeFileString(`${root}/child/nested.txt`, "nested")
            yield* fs.writeFileString(`${root}/direct.txt`, "direct")
          }),
          recursive === undefined ? undefined : { recursive }
        )

        assert.deepStrictEqual(
          events,
          recursive === true
            ? [
              { _tag: "Create", path: `${root}/child/nested.txt` },
              { _tag: "Create", path: `${root}/direct.txt` }
            ]
            : [{ _tag: "Create", path: `${root}/direct.txt` }]
        )
      }))
  }

  it.effect(
    "should complete filesystem operations when directory depth exceeds the call stack",
    () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.writeFileString("/file.txt", "before")
        const file = yield* fs.open("/file.txt", { flag: "r+" })
        // This depth exercises traversal beyond the JavaScript call stack through public operations.
        yield* fs.makeDirectory("/d".repeat(6_000), { recursive: true })

        const written = yield* Effect.exit(file.writeAll(encoder.encode("AFTER!")))

        const withoutWatchers = {
          succeeded: Exit.isSuccess(written),
          contents: yield* fs.readFileString("/file.txt"),
          position: yield* file.seek(0n, "current")
        }

        const watcher = yield* fs.watch("/file.txt").pipe(
          Stream.take(1),
          Stream.runCollect,
          Effect.forkChild({ startImmediately: true })
        )

        yield* file.seek(0n, "start")
        const watchedWrite = yield* Effect.exit(file.writeAll(encoder.encode("second")))

        const withWatcher = {
          succeeded: Exit.isSuccess(watchedWrite),
          contents: yield* fs.readFileString("/file.txt"),
          position: yield* file.seek(0n, "current")
        }

        assert.deepStrictEqual({ withoutWatchers, withWatcher }, {
          withoutWatchers: { succeeded: true, contents: "AFTER!", position: 6n },
          withWatcher: { succeeded: true, contents: "second", position: 6n }
        })
        const events = yield* Fiber.join(watcher)
        assert.deepStrictEqual(events, [{ _tag: "Update", path: "/file.txt" }])

        const listed = yield* Effect.exit(fs.readDirectory("/d", { recursive: true }))
        const copied = yield* Effect.exit(fs.copy("/d", "/copy"))
        const moved = yield* Effect.exit(fs.rename("/d", "/moved"))

        assert.deepStrictEqual({
          listing: Exit.isFailure(listed) ? Cause.pretty(listed.cause) : undefined,
          copy: Exit.isFailure(copied) ? Cause.pretty(copied.cause) : undefined,
          rename: Exit.isFailure(moved) ? Cause.pretty(moved.cause) : undefined
        }, { listing: undefined, copy: undefined, rename: undefined })

        if (Exit.isSuccess(listed)) {
          assert.strictEqual(listed.value.length, 5_999)
          assert.strictEqual(listed.value[5_998], Array(5_999).fill("d").join("/"))
        }

        assert.isFalse(yield* fs.exists("/d"))
        assert.strictEqual((yield* fs.stat(`/copy${"/d".repeat(5_999)}`)).type, "Directory")
        assert.strictEqual((yield* fs.stat(`/moved${"/d".repeat(5_999)}`)).type, "Directory")
      }),
    120_000
  )

  for (const suffix of [".", ".."]) {
    it.effect(`should publish directory creation when recursive mkdir ends in ${suffix}`, () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make

        const events = yield* watchEvents(
          "/",
          1,
          Effect.gen(function*() {
            yield* fs.makeDirectory(`/new/${suffix}`, { recursive: true })
            yield* fs.writeFileString("/sentinel", "done")
          })
        ).pipe(Effect.provideService(FileSystem.FileSystem, fs))

        assert.isTrue(yield* fs.exists("/new"))
        assert.deepStrictEqual(events, [{ _tag: "Create", path: "/new" }])
      }))
  }

  it.effect("should publish normalized events in commit order when memory paths mutate", () =>
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      yield* fs.makeDirectory("/watch-events")

      const events = yield* watchEvents(
        "/watch-events",
        6,
        Effect.gen(function*() {
          yield* fs.writeFileString("/watch-events/file.txt", "content")
          yield* fs.writeFileString("/watch-events/file.txt", "updated")
          yield* fs.remove("/watch-events/file.txt")
          yield* fs.writeFileString("/watch-events/old.txt", "content")
          yield* fs.rename("/watch-events/old.txt", "/watch-events/new.txt")
        })
      )

      assert.deepStrictEqual(events, [
        { _tag: "Create", path: "/watch-events/file.txt" },
        { _tag: "Update", path: "/watch-events/file.txt" },
        { _tag: "Remove", path: "/watch-events/file.txt" },
        { _tag: "Create", path: "/watch-events/old.txt" },
        { _tag: "Remove", path: "/watch-events/old.txt" },
        { _tag: "Create", path: "/watch-events/new.txt" }
      ])
    }))

  it.effect("should publish an update through an alias when its hard-linked file changes", () =>
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      yield* fs.writeFileString("/original.txt", "content")
      yield* fs.link("/original.txt", "/alias.txt")

      const events = yield* watchEvents(
        "/alias.txt",
        1,
        fs.writeFileString("/original.txt", "updated")
      )

      assert.deepStrictEqual(events, [{ _tag: "Update", path: "/alias.txt" }])
    }))
})

describe("memory adapter compatibility", () => {
  for (const root of ["/", "//", ".", "/directory/..", "/alias/../"]) {
    it.layer(NodeCrypto.layer)((it) => {
      it.effect(`should reject recursive removal without changing the tree when the target is ${root}`, () =>
        Effect.gen(function*() {
          const fs = yield* MemoryFileSystem.make
          yield* fs.makeDirectory("/directory")
          yield* fs.symlink("/directory", "/alias")
          yield* fs.writeFileString("/directory/sentinel", "keep")
          const before = yield* fs.readDirectory("/", { recursive: true })
          const error = yield* Effect.flip(fs.remove(root, { recursive: true }))
          assert.deepStrictEqual(yield* fs.readDirectory("/", { recursive: true }), before)
          assert.strictEqual(error.reason._tag, "BadResource")
          assert.strictEqual(yield* fs.readFileString("/directory/sentinel"), "keep")
        }))
    })
  }

  for (const nested of [false, true]) {
    it.layer(NodeCrypto.layer)((it) => {
      it.effect(`should replace a destination symlink without changing its target when copying a ${nested ? "directory" : "file"}`, () =>
        Effect.gen(function*() {
          const fs = yield* MemoryFileSystem.make
          yield* fs.makeDirectory("/source")
          yield* fs.makeDirectory("/destination")
          yield* fs.writeFileString("/source/file", "copied")
          yield* fs.writeFileString("/external", "untouched")
          yield* fs.symlink("/external", "/destination/file")

          if (nested) yield* fs.copy("/source", "/destination", { overwrite: true })
          else yield* fs.copy("/source/file", "/destination/file", { overwrite: true })
          assert.strictEqual(yield* fs.readFileString("/external"), "untouched")
          assert.strictEqual(yield* fs.readFileString("/destination/file"), "copied")
          yield* Effect.flip(fs.readLink("/destination/file"))
        }))
    })
  }

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should preserve a destination directory symlink when copying a tree over it", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.makeDirectory("/source/child", { recursive: true })
        yield* fs.makeDirectory("/destination")
        yield* fs.makeDirectory("/outside")
        yield* fs.writeFileString("/source/child/file", "copied")
        yield* fs.symlink("/outside", "/destination/child")

        const error = yield* Effect.flip(fs.copy("/source", "/destination", { overwrite: true }))

        assert.strictEqual(error.reason._tag, "BadResource")
        assert.strictEqual(yield* fs.readLink("/destination/child"), "/outside")
        assert.deepStrictEqual(yield* fs.readDirectory("/outside"), [])
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should leave the destination absent when copying root into its descendant is rejected", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.makeDirectory("/parent")
        yield* fs.writeFileString("/parent/file", "keep")

        const error = yield* Effect.flip(fs.copy("/", "/parent/copy"))

        assert.strictEqual(error.reason._tag, "BadArgument")
        assert.deepStrictEqual(yield* fs.readDirectory("/parent"), ["file"])
        assert.strictEqual(yield* fs.readFileString("/parent/file"), "keep")
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should preserve a destination symlink and its target when replacement exceeds capacity", () =>
      Effect.gen(function*() {
        const fs = yield* Vfs.Volume.pipe(Effect.flatMap(MemoryFileSystem.bind()))
        yield* fs.writeFileString("/source", "x".repeat(32))
        yield* fs.writeFileString("/external", "safe")
        yield* fs.symlink("/external", "/destination")

        const watched = yield* Testing.collectChanges(fs.watch("/"), 1)

        const error = yield* Effect.flip(fs.copy("/source", "/destination", { overwrite: true }))
        assert.strictEqual(error.reason._tag, "Unknown")
        assert.strictEqual(yield* fs.readLink("/destination"), "/external")
        assert.strictEqual(yield* fs.readFileString("/external"), "safe")
        assert.deepStrictEqual(yield* fs.readDirectory("/"), ["destination", "external", "source"])
        yield* fs.makeDirectory("/sentinel")
        assert.deepStrictEqual(yield* watched, [{ _tag: "Create", path: "/sentinel" }])
      }).pipe(Effect.provide(Testing.layer({ volume: { maxBytes: ByteSize.bytes(45) } }))))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should replace a symlink within capacity when its storage can be reused", () =>
      Effect.gen(function*() {
        const fs = yield* Vfs.Volume.pipe(Effect.flatMap(MemoryFileSystem.bind()))
        yield* fs.writeFileString("/source", "copied")
        yield* fs.writeFileString("/external", "safe")
        yield* fs.symlink("/external", "/destination")

        const watched = yield* Testing.collectChanges(fs.watch("/"), 1)

        yield* fs.copy("/source", "/destination", { overwrite: true })
        assert.strictEqual(yield* fs.readFileString("/destination"), "copied")
        assert.strictEqual(yield* fs.readFileString("/external"), "safe")
        const events = yield* watched
        assert.strictEqual(events.length, 1)
        assert.strictEqual(events[0]?.path, "/destination")
        assert.deepStrictEqual(yield* fs.readDirectory("/"), ["destination", "external", "source"])
      }).pipe(Effect.provide(Testing.layer({ volume: { maxBytes: ByteSize.bytes(19), maxEntries: 3 } }))))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should copy source mode and contents to existing destination aliases when copying a file", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.writeFileString("/source", "copied", { mode: 0o600 })
        yield* fs.writeFileString("/destination", "old", { mode: 0o777 })
        yield* fs.link("/destination", "/alias")
        const handle = yield* fs.open("/destination")
        const before = yield* fs.stat("/destination")

        const watched = yield* Testing.collectChanges(fs.watch("/"), 3)

        yield* fs.copyFile("/source", "/destination")
        const after = yield* fs.stat("/destination")
        assert.strictEqual(after.mode & 0o7777, 0o600)
        assert.deepStrictEqual(after.ino, before.ino)
        assert.strictEqual((yield* fs.stat("/alias")).mode & 0o7777, 0o600)
        assert.strictEqual(new TextDecoder().decode(Option.getOrThrow(yield* handle.readAlloc(6))), "copied")
        yield* fs.makeDirectory("/sentinel")
        assert.deepStrictEqual(yield* watched, [
          { _tag: "Update", path: "/destination" },
          { _tag: "Update", path: "/alias" },
          { _tag: "Create", path: "/sentinel" }
        ])
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should preserve destination bytes and metadata when copying mode is denied", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.Volume
        const owner = yield* MemoryFileSystem.bind(volume)

        const guest = yield* MemoryFileSystem.bind(volume, {
          identity: { uid: 1, gid: 1, groups: [], privileged: false }
        })

        yield* owner.writeFileString("/source", "copied", { mode: 0o644 })
        yield* owner.writeFileString("/destination", "keep", { mode: 0o666 })
        const before = yield* owner.stat("/destination")

        const watched = yield* Testing.collectChanges(owner.watch("/"), 1)

        const error = yield* Effect.flip(guest.copyFile("/source", "/destination"))
        assert.strictEqual(error.reason._tag, "PermissionDenied")
        assert.deepStrictEqual(yield* owner.stat("/destination"), before)
        assert.strictEqual(yield* owner.readFileString("/destination"), "keep")
        yield* owner.makeDirectory("/sentinel")
        assert.deepStrictEqual(yield* watched, [{ _tag: "Create", path: "/sentinel" }])
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should leave a file unchanged when copied to itself or a hard-link alias", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.writeFileString("/source", "unchanged", { mode: 0o600 })
        yield* fs.link("/source", "/alias")
        const before = yield* fs.stat("/source")

        const watched = yield* Testing.collectChanges(fs.watch("/"), 1)

        yield* fs.copyFile("/source", "/source")
        yield* fs.copyFile("/source", "/alias")
        assert.deepStrictEqual(yield* fs.stat("/source"), before)
        yield* fs.makeDirectory("/sentinel")
        assert.deepStrictEqual(yield* watched, [{ _tag: "Create", path: "/sentinel" }])
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should keep special mode bits when copying a directory tree", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.makeDirectory("/source")
        yield* fs.writeFileString("/source/tool", "run")
        yield* fs.chmod("/source/tool", 0o4755)

        yield* fs.copy("/source", "/copy")

        assert.strictEqual((yield* fs.stat("/copy/tool")).mode & 0o7777, 0o4755)
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should report out of space when a copy exceeds volume capacity", () =>
      Effect.gen(function*() {
        const fs = yield* Vfs.Volume.pipe(Effect.flatMap(MemoryFileSystem.bind()))
        yield* fs.makeDirectory("/source")
        yield* fs.writeFileString("/source/a", "0123456789")

        const error = yield* Effect.flip(fs.copy("/source", "/copy"))

        assert.deepStrictEqual([error.reason._tag, error.reason.description], ["Unknown", "NoSpace"])
        assert.isFalse(yield* fs.exists("/copy"))
      }).pipe(Effect.provide(Testing.layer({ volume: { maxBytes: ByteSize.bytes(16) } }))))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should reject copying a file when the destination is its hard link", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.writeFileString("/source", "keep")
        yield* fs.link("/source", "/alias")

        const error = yield* Effect.flip(fs.copy("/source", "/alias", { overwrite: true }))

        assert.strictEqual(error.reason._tag, "BadArgument")
        assert.strictEqual(yield* fs.readFileString("/alias"), "keep")
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should create no directory when a recursive makeDirectory fails partway", () =>
      Effect.gen(function*() {
        const fs = yield* Vfs.Volume.pipe(Effect.flatMap(MemoryFileSystem.bind()))

        // The third directory is past the volume's entry limit, so the first two are not created either.
        const error = yield* Effect.flip(fs.makeDirectory("/a/b/c", { recursive: true }))

        assert.deepStrictEqual([error.reason._tag, error.reason.description], ["Unknown", "NoSpace"])
        assert.isFalse(yield* fs.exists("/a"))
      }).pipe(Effect.provide(Testing.layer({ volume: { maxEntries: 2 } }))))
  })

  // As Node does, a recursive listing reads a directory it may read but not search and fails below it.
  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should fail a recursive listing when the caller cannot search a directory", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.Volume
        const owner = yield* MemoryFileSystem.bind(volume)
        yield* owner.makeDirectory("/listed/inner", { recursive: true })
        yield* owner.writeFileString("/listed/inner/file", "x")
        yield* owner.chmod("/listed", 0o444)

        const guest = yield* MemoryFileSystem.bind(volume, {
          identity: { uid: 1, gid: 1, groups: [], privileged: false }
        })

        assert.deepStrictEqual(yield* guest.readDirectory("/listed"), ["inner"])
        const error = yield* Effect.flip(guest.readDirectory("/listed", { recursive: true }))
        assert.strictEqual(error.reason._tag, "PermissionDenied")
      }).pipe(Effect.provide(Testing.layer())))
  })
})

// A caller-supplied service stands in for a platform implementation such as
// `NodeCrypto` or `BunCrypto`.
const identityDigest = Digest.Digest.of({
  digest: (_algorithm, data) => Effect.succeed(data),
  digestHex: (_algorithm, data) => Effect.succeed(Hex.encode(data))
})

const suppliedCrypto = Layer.mergeAll(
  Layer.succeed(SecureRandom.SecureRandom, SecureRandom.make((size) => new Uint8Array(size).fill(7))),
  Layer.succeed(Digest.Digest, identityDigest)
)

it.effect("community construction retains random identity draws and epoch-dated root defaults", () =>
  Effect.gen(function*() {
    const requests: Array<number> = []

    const secureRandom = SecureRandom.make((size) => {
      requests.push(size)

      return new Uint8Array(size).fill(requests.length)
    })

    const fs = yield* MemoryFileSystem.make.pipe(
      Effect.provideService(SecureRandom.SecureRandom, secureRandom),
      Effect.provideService(Digest.Digest, identityDigest)
    )

    assert.deepStrictEqual(requests, [16, 16, 16, 16])

    for (const path of ["/", "/tmp"]) {
      const metadata = yield* fs.stat(path)
      assert.strictEqual(Option.getOrThrow(metadata.mtime).getTime(), 0)
      assert.strictEqual(Option.getOrThrow(metadata.birthtime).getTime(), 0)
    }
  }))

it.layer(NodeCrypto.layer)((it) => {
  it.effect("should mint a usable filesystem when crypto is absent or supplied", () =>
    Effect.gen(function*() {
      const withoutCrypto = yield* MemoryFileSystem.make

      yield* withoutCrypto.writeFileString("/tmp/greeting.txt", "hello")
      assert.strictEqual(yield* withoutCrypto.readFileString("/tmp/greeting.txt"), "hello")

      const withCrypto = yield* Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        yield* fs.writeFileString("/tmp/greeting.txt", "hello")

        return yield* fs.readFileString("/tmp/greeting.txt")
      }).pipe(Effect.provide(MemoryFileSystem.layer.pipe(Layer.provide(suppliedCrypto))))

      assert.strictEqual(withCrypto, "hello")
    }))
})

const GUEST = { uid: 1, gid: 1, groups: [], privileged: false } as const

// A guest bound to a volume with a guest-owned /work, so permission checks apply as they do to an unprivileged
// Node process. Each expectation matches what Node does on a real filesystem.
const guest = Effect.gen(function*() {
  const volume = yield* Vfs.Volume
  const owner = yield* MemoryFileSystem.bind(volume)
  yield* owner.makeDirectory("/work")
  yield* owner.chown("/work", GUEST.uid, GUEST.gid)

  return yield* MemoryFileSystem.bind(volume, { identity: GUEST })
}).pipe(Effect.provide(Testing.layer()))

describe("permission parity with Node", () => {
  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should create a recursive directory when its mode lacks owner search", () =>
      Effect.gen(function*() {
        const fs = yield* guest
        const outcome = yield* Effect.result(fs.makeDirectory("/work/sealed", { recursive: true, mode: 0o600 }))

        assert.isTrue(Result.isSuccess(outcome))
        assert.isTrue(yield* fs.exists("/work/sealed"))
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should refuse recursive directory creation when a file already exists", () =>
      Effect.gen(function*() {
        const fs = yield* guest
        yield* fs.writeFileString("/work/file", "x")
        const error = yield* Effect.flip(fs.makeDirectory("/work/file", { recursive: true }))

        assert.strictEqual(error.reason._tag, "AlreadyExists")
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should remove a tree when a sealed child directory is empty", () =>
      Effect.gen(function*() {
        const fs = yield* guest
        yield* fs.makeDirectory("/work/tree/sealed", { recursive: true })
        yield* fs.writeFileString("/work/tree/file", "x")
        yield* fs.chmod("/work/tree/sealed", 0o000)
        yield* fs.remove("/work/tree", { recursive: true })

        assert.isFalse(yield* fs.exists("/work/tree"))
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should refuse to remove a tree when a sealed child contains entries", () =>
      Effect.gen(function*() {
        const fs = yield* guest
        yield* fs.makeDirectory("/work/tree/sealed", { recursive: true })
        yield* fs.writeFileString("/work/tree/sealed/file", "x")
        yield* fs.chmod("/work/tree/sealed", 0o000)
        const error = yield* Effect.flip(fs.remove("/work/tree", { recursive: true }))

        assert.strictEqual(error.reason._tag, "PermissionDenied")
      }))
  })
})

describe("adapter glob compatibility", () => {
  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should traverse sibling directories and symlinks with a pending operation limit of one", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.bind(yield* Vfs.make({ maxPendingOperations: 1 }))

        for (const name of ["a", "b", "c"]) {
          yield* fs.makeDirectory(name)
          yield* fs.writeFileString(`${name}/file.ts`, "")
          yield* fs.symlink("file.ts", `${name}/link.ts`)
          yield* fs.symlink("file.ts", `${name}/other.ts`)
        }

        const matches = yield* fs.glob("**/*.ts").pipe(Effect.provideService(Scheduler.MaxOpsBeforeYield, 16))
        assert.deepStrictEqual(matches, [
          "a/file.ts",
          "a/link.ts",
          "a/other.ts",
          "b/file.ts",
          "b/link.ts",
          "b/other.ts",
          "c/file.ts",
          "c/link.ts",
          "c/other.ts"
        ])
      }))
    it.effect("should match Unicode characters and include hidden names only when requested", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.makeDirectory("/glob/.hidden", { recursive: true })

        for (const name of ["a.ts", "😀.ts", ".dot.ts", ".hidden/child.ts"]) {
          yield* fs.writeFileString(`/glob/${name}`, "x")
        }

        assert.deepStrictEqual(yield* fs.glob("?.ts", { root: "/glob" }), ["a.ts", "😀.ts"])
        assert.deepStrictEqual(yield* fs.glob("??.ts", { root: "/glob" }), [])
        assert.deepStrictEqual(yield* fs.glob("**/*.ts", { root: "/glob" }), ["a.ts", "😀.ts"])
        assert.deepStrictEqual(yield* fs.glob(".*.ts", { root: "/glob" }), [".dot.ts"])
        assert.deepStrictEqual(yield* fs.glob(".hidden/*.ts", { root: "/glob" }), [".hidden/child.ts"])
        assert.deepStrictEqual(yield* fs.glob(PathFilter.select("**/*.ts", { dot: true }), { root: "/glob" }), [
          ".dot.ts",
          ".hidden/child.ts",
          "a.ts",
          "😀.ts"
        ])
      }))
    it.effect("should traverse depth first without emitting the implicit root and prune excluded directories", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.bind(
          yield* Vfs.fromFixture({
            entries: [
              { kind: "file", path: "/z", bytes: encoder.encode("z") },
              { kind: "directory", path: "/a" },
              { kind: "file", path: "/a/child", bytes: encoder.encode("a") },
              { kind: "symlink", path: "/link", target: "a" }
            ]
          })
        )

        assert.deepStrictEqual(yield* fs.glob("**"), ["a", "a/child", "link", "z"])
        assert.deepStrictEqual(yield* fs.glob("**/"), ["a"])
        assert.deepStrictEqual(yield* fs.glob(["**", "!a/"]), ["link", "z"])
        assert.deepStrictEqual(yield* fs.glob(["**", "!**/"]), ["link", "z"])
        assert.deepStrictEqual(yield* fs.glob("**", { root: "/link" }), ["child"])
        assert.deepStrictEqual(yield* fs.glob("/a/**"), ["/a", "/a/child"])
        assert.deepStrictEqual(yield* fs.readDirectory("/", { recursive: true }), ["a", "a/child", "link", "z"])
      }))
    it.effect("should accept literal malformed classes and normalized or absolute patterns", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.makeDirectory("/patterns/a", { recursive: true })
        yield* fs.writeFileString("/patterns/[", "x")
        yield* fs.writeFileString("/patterns/a/b", "x")
        assert.deepStrictEqual(yield* fs.glob("[", { root: "/patterns" }), ["["])
        assert.deepStrictEqual(yield* fs.glob("./a//b", { root: "/patterns" }), ["a/b"])
        assert.deepStrictEqual(yield* fs.glob("/patterns/["), ["/patterns/["])
        assert.deepStrictEqual(yield* fs.glob(["**", "!["], { root: "/patterns" }), ["a", "a/b"])
      }))
    it.effect("should return no matches for missing and non-directory roots", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.writeFileString("/file", "x")

        for (const root of ["/missing", "/file"]) assert.deepStrictEqual(yield* fs.glob("**", { root }), [])
      }))
    it.effect("should prune excluded byte-name subtrees and retain strict decoding for observed names", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.fromFixture({ entries: [{ kind: "directory", path: "/excluded" }] })
        const caller = yield* volume.caller()
        yield* caller.writeFile(
          yield* Vfs.pathFromBytes(new Uint8Array([...encoder.encode("/excluded/"), 255])),
          encoder.encode("x"),
          { access: "write", create: "exclusive" }
        )
        const fs = yield* MemoryFileSystem.bind(volume)

        for (const exclude of ["!excluded/", "!**/"]) assert.deepStrictEqual(yield* fs.glob(["**", exclude]), [])
        const observed = systemReason(yield* Effect.flip(fs.glob("**")))
        assert.deepStrictEqual([observed._tag, observed.method, observed.pathOrDescriptor, observed.description], [
          "InvalidData",
          "readDirectoryEntries",
          "excluded",
          "UnrepresentableName"
        ])
        const reason = systemReason(yield* Effect.flip(fs.readDirectory("/", { recursive: true })))
        assert.strictEqual(reason.description, "UnrepresentableName")
      }))
    it.effect("should skip unreadable wildcard directories but propagate named directory failures", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.fromFixture({
          entries: [
            { kind: "directory", path: "/excluded", metadata: { mode: 0o000 } },
            { kind: "file", path: "/excluded/child", bytes: encoder.encode("x") }
          ]
        })

        const fs = yield* MemoryFileSystem.bind(volume, { identity: { uid: 1, gid: 1, groups: [], privileged: false } })

        for (const exclude of ["!excluded/", "!**/"]) assert.deepStrictEqual(yield* fs.glob(["**", exclude]), [])
        assert.deepStrictEqual(yield* fs.glob("**"), ["excluded"])
        const named = systemReason(yield* Effect.flip(fs.glob("excluded/*")))
        assert.deepStrictEqual([named._tag, named.method, named.pathOrDescriptor], [
          "PermissionDenied",
          "readDirectoryEntries",
          "excluded"
        ])
      }))
  })
})

const MAXIMUM_MS = 8_640_000_000_000_000
const MAXIMUM_NS = BigInt(MAXIMUM_MS) * 1_000_000n

const overflowingFixture = (field: "atimeNs" | "mtimeNs" | "birthtimeNs", timestamp: bigint): Vfs.Fixture => ({
  entries: [{ kind: "file", path: "/file", bytes: new Uint8Array([42]), metadata: { [field]: timestamp } }]
})

const BOUNDARY_FIXTURE: Vfs.Fixture = {
  entries: [{
    kind: "file",
    path: "/file",
    bytes: new Uint8Array(),
    metadata: { atimeNs: -MAXIMUM_NS, mtimeNs: MAXIMUM_NS, birthtimeNs: -1_999_999n, ctimeNs: 10n ** 100n }
  }]
}

describe("adapter timestamp conversion", () => {
  for (const field of ["atimeNs", "mtimeNs", "birthtimeNs"] as const) {
    for (const sign of [-1n, 1n]) {
      it.layer(NodeCrypto.layer)((it) => {
        it.effect(`should fail stat with InvalidData when ${field} exceeds the Date range with sign ${sign}`, () =>
          Effect.gen(function*() {
            const caller = yield* Vfs.Caller
            const before = yield* caller.stat("/file")
            const fs = yield* Vfs.Volume.pipe(Effect.flatMap(MemoryFileSystem.bind()))
            const file = yield* fs.open("/file")
            const pathError = yield* Effect.flip(fs.stat("/file"))
            const handleError = yield* Effect.flip(file.stat)

            for (const error of [pathError, handleError]) {
              assert.strictEqual(error.reason._tag, "InvalidData")
              assert.strictEqual(error.reason.method, "stat")
              assert.include(error.reason.description ?? "", field)
            }

            assert.instanceOf(pathError.reason, PlatformError.SystemError)
            assert.instanceOf(handleError.reason, PlatformError.SystemError)
            assert.strictEqual(pathError.reason.pathOrDescriptor, "/file")
            assert.isNumber(handleError.reason.pathOrDescriptor)
            assert.deepStrictEqual(yield* caller.stat("/file"), before)
          }).pipe(Effect.provide(Testing.layer({ fixture: overflowingFixture(field, sign * 10n ** 100n) }))))
      })
    }
  }

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should return independent valid dates when timestamps reach Date boundaries", () =>
      Effect.gen(function*() {
        const fs = yield* Vfs.Volume.pipe(Effect.flatMap(MemoryFileSystem.bind()))
        const file = yield* fs.open("/file")

        for (const info of [yield* fs.stat("/file"), yield* file.stat]) {
          assert.strictEqual(Option.getOrThrow(info.atime).getTime(), -MAXIMUM_MS)
          assert.strictEqual(Option.getOrThrow(info.mtime).getTime(), MAXIMUM_MS)
          assert.strictEqual(Option.getOrThrow(info.birthtime).getTime(), -1)
          Option.getOrThrow(info.atime).setTime(0)
        }

        assert.strictEqual(Option.getOrThrow((yield* fs.stat("/file")).atime).getTime(), -MAXIMUM_MS)
      }).pipe(Effect.provide(Testing.layer({ fixture: BOUNDARY_FIXTURE }))))
  })
})

const systemReason = (error: PlatformError.PlatformError): PlatformError.SystemError =>
  error.reason instanceof PlatformError.SystemError ? error.reason : assert.fail("Expected a system error")

const bytes = new TextEncoder()

describe("core-backed memory bindings", () => {
  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should share file contents and keep cursors independent when bindings use one volume", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.Volume
        const core = yield* Vfs.Caller
        const a = yield* MemoryFileSystem.bind(volume)
        const b = yield* MemoryFileSystem.bind(volume)
        yield* core.writeFile("/f", bytes.encode("abc"), { access: "write", create: "exclusive" })
        const af = yield* a.open("/f")
        const bf = yield* b.open("/f")
        const read = yield* af.readAlloc(1)
        assert.isTrue(Option.isSome(read))
        assert.strictEqual(yield* bf.seek(0n, "current"), 0n)
        yield* b.writeFileString("/f", "xyz")
        assert.strictEqual(new TextDecoder().decode(Option.getOrThrow(yield* bf.readAlloc(3))), "xyz")
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should leave the volume namespace unchanged when binding an adapter", () =>
      Effect.gen(function*() {
        const adapter = yield* MemoryFileSystem.bind(yield* Vfs.Volume)
        assert.isFalse(yield* adapter.exists("/tmp"))
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    for (const outcome of ["success", "failure", "interruption"] as const) {
      it.effect(`should release an unlinked file when ${outcome} closes its adapter scope`, () =>
        Effect.gen(function*() {
          const volume = yield* Vfs.Volume
          const core = yield* Vfs.Caller
          const adapter = yield* MemoryFileSystem.bind(volume)
          yield* adapter.writeFileString("/f", "xy")
          const ready = yield* Deferred.make<FileSystem.File>()
          const finish = yield* Deferred.make<void>()

          const owner = yield* Effect.scoped(Effect.gen(function*() {
            const file = yield* adapter.open("/f")
            yield* Deferred.succeed(ready, file)
            yield* Deferred.await(finish)

            if (outcome === "failure") return yield* Effect.fail("selected failure")
          })).pipe(Effect.forkChild({ startImmediately: true }))

          const file = yield* Deferred.await(ready)
          yield* core.unlink("/f")
          assert.deepStrictEqual(yield* volume.usage, { usedBytes: 2n, entries: 0 })
          assert.deepStrictEqual(Option.getOrThrow(yield* file.readAlloc(2)), bytes.encode("xy"))

          if (outcome === "interruption") yield* Fiber.interrupt(owner)
          else yield* Deferred.succeed(finish, undefined)
          const exit = yield* Fiber.await(owner)
          assert.strictEqual(Exit.isSuccess(exit), outcome === "success")

          if (Exit.isFailure(exit)) {
            if (outcome === "failure") {
              assert.deepStrictEqual(Cause.findErrorOption(exit.cause), Option.some("selected failure"))
            } else assert.isTrue(Cause.hasInterruptsOnly(exit.cause))
          }

          assert.deepStrictEqual(yield* volume.usage, { usedBytes: 0n, entries: 0 })
          assert.strictEqual((yield* Effect.flip(file.readAlloc(1))).reason._tag, "BadResource")
          yield* adapter.writeFileString("/f", "new")
          assert.strictEqual(yield* adapter.readFileString("/f"), "new")
        }).pipe(Effect.provide(Testing.layer())))
    }
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should close only the handle owned by a binding when its scope closes", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.Volume
        const a = yield* MemoryFileSystem.bind(volume)
        const b = yield* MemoryFileSystem.bind(volume)
        yield* b.writeFileString("/f", "xyz")
        const scope = yield* Scope.make()
        const closed = yield* a.open("/f").pipe(Scope.provide(scope))
        yield* Scope.close(scope, Exit.void)
        yield* Effect.flip(closed.readAlloc(1))
        assert.strictEqual(yield* closed.seek(10n, "start"), 0n)
        assert.strictEqual(yield* b.readFileString("/f"), "xyz")
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should deliver direct core and alias writes in commit order when an adapter watches", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        const adapter = yield* MemoryFileSystem.bind(yield* Vfs.Volume)
        yield* core.writeFile("/f", bytes.encode("old"), { access: "write", create: "exclusive" })
        yield* core.link("/f", "/alias")
        const changes = yield* Testing.collectChanges(adapter.watch("/"), 4)

        yield* core.writeFile("/f", bytes.encode("new"), { access: "write", truncate: true })
        yield* core.rename("/alias", "/renamed")
        assert.deepStrictEqual(yield* changes, [
          { _tag: "Update", path: "/f" },
          { _tag: "Update", path: "/alias" },
          { _tag: "Remove", path: "/alias" },
          { _tag: "Create", path: "/renamed" }
        ])
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should recover subtree changes when a watch overflows during rescan", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.Volume
        const core = yield* Vfs.Caller
        yield* core.mkdir("/sub")
        const adapter = yield* MemoryFileSystem.bind(volume)
        const scope = yield* Scope.make()
        const stream = yield* volume.watch().pipe(Scope.provide(scope))
        yield* core.mkdir("/sub/a")
        yield* core.mkdir("/sub/b")
        const marker = yield* Stream.runCollect(Stream.take(stream, 2))
        assert.deepEqual(Array.from(marker, (event) => event._tag), ["Create", "Rescan"])
        yield* Scope.close(scope, Exit.void)

        const first = yield* Deferred.make<void>()
        const resume = yield* Deferred.make<void>()

        const watch = yield* adapter.watch("/sub").pipe(
          Stream.tap(() => Deferred.succeed(first, undefined).pipe(Effect.andThen(Deferred.await(resume)))),
          Stream.runDrain,
          Effect.flip,
          Effect.forkChild({ startImmediately: true })
        )

        yield* Effect.yieldNow
        yield* core.mkdir("/sub/c")
        yield* Deferred.await(first)
        yield* core.mkdir("/sub/d")
        yield* core.mkdir("/sub/e")
        yield* Deferred.succeed(resume, undefined)
        const error = yield* Fiber.join(watch)
        assert.strictEqual(error.reason._tag, "Unknown")
        assert.isTrue(MemoryFileSystem.isWatchOverflow(error))

        const newWatchReady = yield* Deferred.make<void>()

        const recovered = yield* adapter.watch("/sub").pipe(
          Stream.take(2),
          Stream.tap(() => Deferred.succeed(newWatchReady, undefined)),
          Stream.runCollect,
          Effect.forkChild({ startImmediately: true })
        )

        yield* Effect.yieldNow
        yield* core.mkdir("/sub/ready")
        yield* Deferred.await(newWatchReady)

        const scanRead = yield* Deferred.make<void>()
        const finishScan = yield* Deferred.make<void>()

        const scan = yield* adapter.readDirectory("/sub").pipe(
          Effect.tap(() => Deferred.succeed(scanRead, undefined)),
          Effect.tap(() => Deferred.await(finishScan)),
          Effect.forkChild({ startImmediately: true })
        )

        yield* Deferred.await(scanRead)
        yield* core.mkdir("/sub/during-rescan")
        yield* Deferred.succeed(finishScan, undefined)
        const scanned = yield* Fiber.join(scan)
        assert.isTrue(scanned.includes("ready"))
        assert.isFalse(scanned.includes("during-rescan"))
        assert.deepStrictEqual(yield* Fiber.join(recovered), [
          { _tag: "Create", path: "/sub/ready" },
          { _tag: "Create", path: "/sub/during-rescan" }
        ])
      }).pipe(Effect.provide(Testing.layer({ volume: { maxWatchEvents: 2 } }))))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should preserve the old file and publish no update when a whole-file write exceeds quota", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        const adapter = yield* MemoryFileSystem.bind(yield* Vfs.Volume)
        yield* adapter.writeFileString("/f", "old")
        const before = yield* core.stat("/f")
        const changes = yield* Testing.collectChanges(adapter.watch("/"), 1)

        yield* Effect.flip(adapter.writeFileString("/f", "too long"))
        assert.deepStrictEqual(yield* core.stat("/f"), before)
        assert.strictEqual(yield* adapter.readFileString("/f"), "old")
        yield* core.mkdir("/sentinel")
        assert.deepStrictEqual(yield* changes, [{ _tag: "Create", path: "/sentinel" }])
      }).pipe(Effect.provide(Testing.layer({ volume: { maxBytes: ByteSize.bytes(3) } }))))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should filter unrelated byte names when converting watched paths to strings", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        const adapter = yield* MemoryFileSystem.bind(yield* Vfs.Volume)
        yield* core.mkdir("/watched")
        const changes = yield* Testing.collectChanges(adapter.watch("/watched"), 1)

        yield* core.mkdir(yield* Vfs.pathFromBytes(new Uint8Array([47, 255])))
        yield* core.mkdir("/watched/child")
        assert.deepStrictEqual(yield* changes, [{ _tag: "Create", path: "/watched/child" }])
        const invalid = yield* Effect.flip(adapter.readDirectory("/"))
        assert.strictEqual(invalid.reason._tag, "InvalidData")
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should keep delivering a watched directory's changes when an ancestor is renamed", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        const adapter = yield* MemoryFileSystem.bind(yield* Vfs.Volume)
        yield* core.mkdir("/project")
        yield* core.mkdir("/project/watched")
        const changes = yield* Testing.collectChanges(adapter.watch("/project/watched"), 1)

        yield* core.rename("/project", "/renamed")
        yield* core.mkdir("/renamed/watched/child")
        assert.deepStrictEqual(yield* changes, [{ _tag: "Create", path: "/renamed/watched/child" }])
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should keep delivering a watched file's updates at its new name when it is renamed", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        const adapter = yield* MemoryFileSystem.bind(yield* Vfs.Volume)
        yield* core.writeFile("/a", bytes.encode("one"), { access: "write", create: "exclusive" })
        const changes = yield* Testing.collectChanges(adapter.watch("/a"), 3)

        yield* core.rename("/a", "/b")
        yield* core.writeFile("/b", bytes.encode("two"), { access: "write" })
        assert.deepStrictEqual(yield* changes, [
          { _tag: "Remove", path: "/a" },
          { _tag: "Create", path: "/b" },
          { _tag: "Update", path: "/b" }
        ])
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should keep delivering a watched file's updates when an ancestor is renamed", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        const adapter = yield* MemoryFileSystem.bind(yield* Vfs.Volume)
        yield* core.mkdir("/d")
        yield* core.writeFile("/d/a", bytes.encode("one"), { access: "write", create: "exclusive" })
        const changes = yield* Testing.collectChanges(adapter.watch("/d/a"), 1)

        yield* core.rename("/d", "/e")
        yield* core.writeFile("/e/a", bytes.encode("two"), { access: "write" })
        assert.deepStrictEqual(yield* changes, [{ _tag: "Update", path: "/e/a" }])
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should not deliver watched file updates when writes use another hard link", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        const adapter = yield* MemoryFileSystem.bind(yield* Vfs.Volume)
        yield* core.writeFile("/a", bytes.encode("one"), { access: "write", create: "exclusive" })
        yield* core.link("/a", "/alias")
        const changes = yield* Testing.collectChanges(adapter.watch("/a"), 1)

        yield* core.writeFile("/alias", bytes.encode("two"), { access: "write" })
        yield* core.writeFile("/a", bytes.encode("three"), { access: "write" })
        assert.deepStrictEqual(yield* changes, [{ _tag: "Update", path: "/a" }])
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should end a watch when the watched directory is removed", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        const adapter = yield* MemoryFileSystem.bind(yield* Vfs.Volume)
        yield* core.mkdir("/watched")
        // Asks for more changes than arrive, so it completes only because the stream ends.
        const changes = yield* Testing.collectChanges(adapter.watch("/watched"), 2)

        yield* core.rmdir("/watched")
        assert.deepStrictEqual(yield* changes, [{ _tag: "Remove", path: "/watched" }])
      }).pipe(Effect.provide(Testing.layer())))
  })

  // Inject the mutation at the caller watch boundary, before atomic registration.
  const changedBeforeFirstWatch = (caller: Vfs.Caller, change: Effect.Effect<unknown, Vfs.FsFailure>): Vfs.Caller => {
    let pending = true

    return {
      ...caller,
      watch: (target, options) =>
        Effect.suspend(() => {
          if (!pending) return caller.watch(target, options)
          pending = false

          return Effect.andThen(Effect.orDie(change), caller.watch(target, options))
        })
    }
  }

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should watch the object a path names once the watch is active when a rename lands as it opens", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        yield* core.mkdir("/w")
        yield* core.mkdir("/x")

        const caller = changedBeforeFirstWatch(
          core,
          Effect.andThen(core.rename("/w", "/x/w"), core.mkdir("/w"))
        )

        const adapter = yield* MemoryFileSystem.bindCaller(caller)
        const changes = yield* Testing.collectChanges(adapter.watch("/w"), 1)

        yield* core.mkdir("/x/w/other")
        yield* core.mkdir("/w/child")
        assert.deepStrictEqual(yield* changes, [{ _tag: "Create", path: "/w/child" }])
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should fail a watch with NotFound when its path is removed as the watch opens", () =>
      Effect.gen(function*() {
        const core = yield* Vfs.Caller
        yield* core.mkdir("/w")
        const adapter = yield* MemoryFileSystem.bindCaller(changedBeforeFirstWatch(core, core.rmdir("/w")))

        const error = yield* Effect.flip(Stream.runCollect(adapter.watch("/w")))
        assert.strictEqual(error._tag, "PlatformError")
        assert.strictEqual(error.reason._tag, "NotFound")
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should preserve hard-link topology when copying a directory", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.makeDirectory("/source/nested", { recursive: true })
        yield* fs.writeFileString("/source/nested/a", "content")
        yield* fs.link("/source/nested/a", "/source/nested/b")
        yield* fs.utimes("/source/nested", 100, 200)
        yield* fs.copy("/source", "/copy", { preserveTimestamps: true })
        assert.deepStrictEqual((yield* fs.stat("/copy/nested/a")).ino, (yield* fs.stat("/copy/nested/b")).ino)
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should preserve directory timestamps when copying with metadata preservation", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.makeDirectory("/source/nested", { recursive: true })
        yield* fs.utimes("/source/nested", 100, 200)
        yield* fs.copy("/source", "/copy", { preserveTimestamps: true })
        assert.strictEqual(Option.getOrThrow((yield* fs.stat("/copy/nested")).mtime).getTime(), 200_000)
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should retain an append handle cursor when its file is truncated", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.writeFileString("/f", "abcd")
        const f = yield* fs.open("/f", { flag: "a+" })
        yield* f.seek(4n, "start")
        yield* f.truncate(1)
        assert.strictEqual(yield* f.seek(0n, "current"), 4n)
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should retain an open cursor when its path is truncated", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.writeFileString("/f", "abcd")
        const g = yield* fs.open("/f", { flag: "r+" })
        yield* g.seek(3n, "start")
        yield* fs.truncate("/f", 0)
        assert.strictEqual(yield* g.seek(0n, "current"), 3n)
      }))
  })
})

describe("overlay memory binding", () => {
  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should expose direct and adapter writes when bound to an overlay volume", () =>
      Effect.gen(function*() {
        const base = yield* (yield* Vfs.fromFixture({
          entries: [{ kind: "file", path: "/f", bytes: bytes.encode("base") }]
        })).snapshot

        const overlay = yield* Vfs.makeOverlay(base)
        const core = yield* overlay.caller()
        const adapter = yield* MemoryFileSystem.bind(overlay)

        yield* adapter.writeFileString("/f", "adapter")
        assert.strictEqual(new TextDecoder().decode(yield* core.readFile("/f")), "adapter")
        yield* core.writeFile("/f", bytes.encode("core"), { access: "write", truncate: true })
        assert.strictEqual(yield* adapter.readFileString("/f"), "core")
        assert.strictEqual((yield* overlay.changes()).length, 1)
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should keep sibling overlay bindings isolated when writes have the same size", () =>
      Effect.gen(function*() {
        const base = yield* (yield* Vfs.fromFixture({
          entries: [{ kind: "file", path: "/f", bytes: bytes.encode("same") }]
        })).snapshot

        const a = yield* MemoryFileSystem.bind(yield* Vfs.makeOverlay(base))
        const b = yield* MemoryFileSystem.bind(yield* Vfs.makeOverlay(base))
        yield* a.writeFileString("/f", "edit")
        assert.strictEqual(yield* a.readFileString("/f"), "edit")
        assert.strictEqual(yield* b.readFileString("/f"), "same")
      }))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should publish direct and adapter rename events in commit order when a destination is replaced", () =>
      Effect.gen(function*() {
        const base = yield* (yield* Vfs.fromFixture({
          entries: [
            { kind: "file", path: "/direct", bytes: bytes.encode("direct") },
            { kind: "file", path: "/source", bytes: bytes.encode("source") },
            { kind: "file", path: "/destination", bytes: bytes.encode("destination") }
          ]
        })).snapshot

        const overlay = yield* Vfs.makeOverlay(base)
        const core = yield* overlay.caller()
        const adapter = yield* MemoryFileSystem.bind(overlay)

        const watched = yield* Testing.collectChanges(adapter.watch("/"), 4)

        yield* core.rename("/direct", "/renamed")
        yield* adapter.rename("/source", "/destination")

        assert.deepStrictEqual(yield* watched, [
          { _tag: "Remove", path: "/direct" },
          { _tag: "Create", path: "/renamed" },
          { _tag: "Remove", path: "/source" },
          { _tag: "Create", path: "/destination" }
        ])
        assert.strictEqual(yield* adapter.readFileString("/destination"), "source")
      }))
  })
})

describe("memory adapter error mapping", () => {
  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should report NoSpace when a write exceeds capacity", () =>
      Effect.gen(function*() {
        const fs = yield* Vfs.Volume.pipe(Effect.flatMap(MemoryFileSystem.bind()))

        const error = yield* Effect.flip(fs.writeFileString("/file", "too large"))

        const reason = systemReason(error)
        assert.strictEqual(reason._tag, "Unknown")
        assert.strictEqual(reason.method, "writeFile")
        assert.strictEqual(reason.pathOrDescriptor, "/file")
        assert.strictEqual(reason.description, "NoSpace")
      }).pipe(Effect.provide(Testing.layer({ volume: { maxBytes: ByteSize.bytes(1) } }))))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should report PermissionDenied with EPERM when ownership denies an operation", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.Volume
        const owner = yield* MemoryFileSystem.bind(volume)
        yield* owner.writeFileString("/file", "x")

        const guest = yield* MemoryFileSystem.bind(volume, {
          identity: { uid: 1, gid: 1, groups: [], privileged: false }
        })

        const error = yield* Effect.flip(guest.chmod("/file", 0o600))

        const reason = systemReason(error)
        assert.strictEqual(reason._tag, "PermissionDenied")
        assert.strictEqual(reason.method, "chmod")
        assert.strictEqual(reason.description, "NotPermitted (EPERM)")
      }).pipe(Effect.provide(Testing.layer())))
  })

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should attribute a missing path to watch when watch subscription fails", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        const error = yield* Effect.flip(fs.watch("/missing").pipe(Stream.runDrain))

        const reason = systemReason(error)
        assert.strictEqual(reason._tag, "NotFound")
        assert.strictEqual(reason.method, "watch")
        assert.strictEqual(reason.pathOrDescriptor, "/missing")
      }))
  })
})

describe("fixture-backed layers", () => {
  const fixture: Vfs.Fixture = {
    entries: [{ kind: "file", path: "/seed.txt", bytes: encoder.encode("seed"), metadata: { mode: 0o600 } }]
  }

  const seeded = MemoryFileSystem.layerFromFixture(fixture)
  const read = Effect.flatMap(FileSystem.FileSystem, (fs) => fs.readFileString("/seed.txt"))
  const write = Effect.flatMap(FileSystem.FileSystem, (fs) => fs.writeFileString("/seed.txt", "changed"))

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should read seeded text when composed with POSIX Path", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        const path = yield* Path.Path
        assert.strictEqual(yield* fs.readFileString(path.join("/", "seed.txt")), "seed")
      }).pipe(Effect.provide(Layer.merge(seeded, Path.layer))))
    it.effect("should isolate writes when the same layer is built separately", () =>
      Effect.gen(function*() {
        yield* write.pipe(Effect.provide(seeded))
        assert.strictEqual(yield* read.pipe(Effect.provide(seeded)), "seed")
      }))
    it.effect.each([
      { fresh: false, expected: "changed", outcome: "share writes", condition: "the same fixture layer" },
      { fresh: true, expected: "seed", outcome: "isolate writes", condition: "fresh fixture layers" }
    ])("should $outcome when sibling services use $condition", ({ fresh, expected }) => {
      class Reader extends Context.Service<Reader, FileSystem.FileSystem>()("test/fixture/Reader") {}

      class Writer extends Context.Service<Writer, FileSystem.FileSystem>()("test/fixture/Writer") {}

      const reader = Layer.effect(Reader, FileSystem.FileSystem).pipe(
        Layer.provide(fresh ? Layer.fresh(seeded) : seeded)
      )

      const writer = Layer.effect(Writer, FileSystem.FileSystem).pipe(
        Layer.provide(fresh ? Layer.fresh(seeded) : seeded)
      )

      return Effect.gen(function*() {
        const writeFs = yield* Writer
        const readFs = yield* Reader
        yield* writeFs.writeFileString("/seed.txt", "changed")

        assert.strictEqual(yield* readFs.readFileString("/seed.txt"), expected)
      }).pipe(Effect.provide(Layer.merge(reader, writer)))
    })
    it.effect("should leave tmp absent when the fixture does not declare it", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        assert.deepStrictEqual(yield* fs.readDirectory("/"), ["seed.txt"])
        const error = yield* Effect.flip(fs.makeTempDirectory())
        assert.strictEqual(error.reason._tag, "NotFound")
      }).pipe(Effect.provide(seeded)))
    it.effect("should create temporary resources when tmp is declared", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        assert.isTrue(yield* fs.exists(yield* fs.makeTempDirectoryScoped()))
      }).pipe(Effect.provide(MemoryFileSystem.layerFromFixture({ entries: [{ kind: "directory", path: "/tmp" }] }))))
    it.effect("should reject an oversized write when fixture volume limits are supplied", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        const error = yield* Effect.flip(fs.writeFileString("/seed.txt", "too long"))
        assert.strictEqual(error.reason._tag, "Unknown")
        assert.strictEqual(error.reason.description, "FileTooLarge")
      }).pipe(Effect.provide(MemoryFileSystem.layerFromFixture(fixture, { maxFileBytes: ByteSize.bytes(4) }))))
    it.effect("should enforce caller credentials when volume options are omitted", () =>
      Effect.gen(function*() {
        const error = yield* Effect.flip(read)
        assert.strictEqual(error.reason._tag, "PermissionDenied")
      }).pipe(Effect.provide(MemoryFileSystem.layerFromFixture(fixture, undefined, {
        identity: { uid: 1000, gid: 1000, groups: [], privileged: false }
      }))))
    it.effect.each([
      {
        name: "fixture",
        layer: MemoryFileSystem.layerFromFixture({
          entries: [
            { kind: "file", path: "/missing/seed.txt", bytes: encoder.encode("seed") }
          ]
        }),
        code: "InvalidStructure",
        field: "parent"
      },
      {
        name: "volume options",
        layer: MemoryFileSystem.layerFromFixture(fixture, { maxEntries: -1 }),
        code: "InvalidArgument",
        field: "maxEntries"
      },
      {
        name: "caller options",
        layer: MemoryFileSystem.layerFromFixture(fixture, undefined, { umask: -1 }),
        code: "InvalidArgument",
        field: "umask"
      }
    ])("should retain typed failures when $name is invalid", ({ layer, code, field }) =>
      Effect.gen(function*() {
        const error = yield* Effect.flip(read.pipe(Effect.provide(layer)))
        assert(Schema.is(Vfs.VfsError)(error))

        assert.strictEqual(error.code, code)
        assert.strictEqual(error.field, field)
      }))
  })
})

it.layer(NodeCrypto.layer)((it) => {
  it.effect("reports Busy with the write path when the borrowed caller rejects admission", () =>
    Effect.gen(function*() {
      const caller = yield* (yield* Vfs.make()).caller()
      const rejected = VfsError.make({ code: "VolumeBusy", operation: "writeFile" })

      const fs = yield* MemoryFileSystem.bindCaller({
        ...caller,
        writeFile: Function.dual(
          3,
          (_entry: Vfs.EntryInput, _bytes: Uint8Array, _options: Vfs.WriteFileOptions) => Effect.fail(rejected)
        )
      })

      const error = yield* Effect.flip(fs.writeFileString("/file", "content"))
      const reason = systemReason(error)
      assert.strictEqual(reason._tag, "Busy")
      assert.strictEqual(reason.method, "writeFile")
      assert.strictEqual(reason.pathOrDescriptor, "/file")
      assert.strictEqual(reason.cause, rejected)
    }))
})

describe("Synchronous execution", () => {
  FileSystemTest.suite(
    "sync memory",
    MemoryFileSystem.layerFromFixture({ entries: [{ kind: "directory", path: "/tmp" }] }, { execution: "sync" })
      .pipe(Layer.provide(NodeCrypto.layer))
  )
})

describe("Copy cleanup and fidelity", () => {
  // The core test seam runs between observing an entry and its coordinated removal.
  const removalSeam = Context.Reference("@effect-vfs/core/VolumeTestSeams", {
    defaultValue: () => ({
      afterSubscribe: Effect.void,
      betweenSnapshotAndSummary: Effect.void,
      beforeTreeRemoval: Effect.void
    })
  })

  const text = new TextEncoder()

  const denied = Object.assign(new Vfs.VfsError({ code: "AccessDenied", operation: "readFile" }), {
    code: "AccessDenied" as const
  })

  const setup = Effect.fnUntraced(function*() {
    const volume = yield* Vfs.make()
    const owner = yield* volume.caller()
    yield* owner.chmod("/", 0o777)
    const caller = yield* volume.caller({ identity: { uid: 1000, gid: 1000, groups: [], privileged: false }, umask: 0 })
    yield* caller.mkdir("/source")

    for (const name of ["a", "b"]) {
      yield* caller.writeFile(`/source/${name}`, text.encode(name), { access: "write", create: "exclusive" })
    }

    const failing = {
      ...caller,
      readFile: Effect.fnUntraced(function*(target: Vfs.TargetInput) {
        if (Vfs.Target.$is("Path")(target)) {
          const path = yield* BytePath.toString(yield* BytePath.fromInput(target.path))

          if (path === "/source/b") return yield* denied
        }

        return yield* caller.readFile(target)
      })
    }

    return { caller, failing }
  })

  it.effect("copy removes an unfinished reject-mode root but preserves overwrite progress", () =>
    Effect.gen(function*() {
      for (const overwrite of [false, true]) {
        const { caller, failing } = yield* setup()
        const fs = yield* MemoryFileSystem.bindCaller(failing)
        const result = yield* Effect.result(fs.copy("/source", "/copy", { overwrite }))
        assert.isTrue(Result.isFailure(result))
        assert.strictEqual(yield* fs.exists("/copy"), overwrite)

        if (overwrite) assert.strictEqual(yield* fs.readFileString("/copy/a"), "a")
        assert.strictEqual(
          yield* caller.readFile("/source/b").pipe(Effect.map((bytes) => new TextDecoder().decode(bytes))),
          "b"
        )
      }
    }).pipe(Effect.provide(NodeCrypto.layer)))

  for (const replacement of ["directory", "symlink"] as const) {
    it.effect(`copy cleanup preserves a replacement ${replacement} and the moved claimed tree`, () =>
      Effect.gen(function*() {
        const { caller, failing } = yield* setup()

        const fs = yield* MemoryFileSystem.bindCaller({
          ...failing,
          readFile: (target) =>
            failing.readFile(target).pipe(Effect.tapError(() =>
              Effect.gen(function*() {
                yield* caller.rename("/copy", "/moved")
                yield* caller.mkdir("/outside")
                yield* caller.writeFile("/outside/keep", text.encode("safe"), { access: "write", create: "exclusive" })

                if (replacement === "symlink") yield* caller.symlink("/outside", "/copy")
                else {
                  yield* caller.mkdir("/copy")
                  yield* caller.writeFile("/copy/keep", text.encode("safe"), { access: "write", create: "exclusive" })
                }
              })
            ))
        })

        assert.isTrue(Result.isFailure(yield* Effect.result(fs.copy("/source", "/copy"))))
        assert.strictEqual(yield* fs.readFileString("/copy/keep"), "safe")
        assert.strictEqual(yield* fs.readFileString("/moved/a"), "a")
        assert.strictEqual(yield* fs.readFileString("/outside/keep"), "safe")
      }).pipe(Effect.provide(NodeCrypto.layer)))
  }

  for (const cleanupFails of [false, true]) {
    it.effect(
      cleanupFails
        ? "copy retains interruption and a cleanup defect"
        : "copy interruption removes the claimed root after an interruptible source read",
      () =>
        Effect.gen(function*() {
          const { caller } = yield* setup()
          const waiting = yield* Deferred.make<void>()

          const fs = yield* MemoryFileSystem.bindCaller({
            ...caller,
            remove: cleanupFails ? () => Effect.fail(denied) : caller.remove,
            readFile: (target) =>
              caller.readFile(target).pipe(Effect.andThen(
                Deferred.succeed(waiting, undefined).pipe(Effect.andThen(Effect.never))
              ))
          })

          const fiber = yield* Effect.forkChild(fs.copy("/source", "/copy"))
          yield* Deferred.await(waiting)
          yield* Fiber.interrupt(fiber)
          const exit = yield* Fiber.await(fiber)
          assert.isTrue(Exit.isFailure(exit))

          if (Exit.isFailure(exit)) {
            assert.isTrue(Cause.hasInterrupts(exit.cause))
            assert.strictEqual(Cause.hasDies(exit.cause), cleanupFails)
          }

          assert.strictEqual(yield* fs.exists("/copy"), cleanupFails)
          assert.isTrue(yield* fs.exists("/source/a"))
        }).pipe(Effect.provide(NodeCrypto.layer))
    )
  }

  for (const cleanupFails of [false, true]) {
    it.effect(
      cleanupFails
        ? "copy restores restrictive modes when cleanup also fails"
        : "copy removes finalized restrictive directories after a metadata failure",
      () =>
        Effect.gen(function*() {
          const { caller } = yield* setup()
          yield* caller.mkdir("/source/nested", { mode: 0o555 })
          yield* caller.chmod("/source", 0o555)

          const fs = yield* MemoryFileSystem.bindCaller({
            ...caller,
            remove: cleanupFails ? () => Effect.fail(denied) : caller.remove,
            utimes: Function.dual(2, (target: Vfs.TargetInput, times: Parameters<Vfs.Caller["utimes"]>[1]) =>
              Effect.gen(function*() {
                if (target === (yield* caller.lookup("/copy"))) {
                  return yield* denied
                }

                yield* caller.utimes(target, times)
              }))
          })

          const exit = yield* Effect.exit(fs.copy("/source", "/copy", { preserveTimestamps: true }))
          assert.isTrue(Exit.isFailure(exit))

          if (Exit.isFailure(exit)) {
            assert.strictEqual(Cause.hasDies(exit.cause), cleanupFails)
          }

          assert.strictEqual(yield* fs.exists("/copy"), cleanupFails)

          if (cleanupFails) {
            assert.strictEqual((yield* fs.stat("/copy")).mode & 0o777, 0o555)
            assert.strictEqual((yield* fs.stat("/copy/nested")).mode & 0o777, 0o555)
          }
        }).pipe(Effect.provide(NodeCrypto.layer))
    )
  }

  it.effect("copy retains the original failure as a defect alongside a cleanup defect", () =>
    Effect.gen(function*() {
      const { caller, failing } = yield* setup()

      const cleanup = Object.assign(new Vfs.VfsError({ code: "AccessDenied", operation: "remove" }), {
        code: "AccessDenied" as const
      })

      const fs = yield* MemoryFileSystem.bindCaller({ ...failing, remove: () => Effect.fail(cleanup) })
      const exit = yield* Effect.exit(fs.copy("/source", "/copy"))
      assert.isTrue(Exit.isFailure(exit))

      if (Exit.isFailure(exit)) {
        assert.deepStrictEqual(exit.cause.reasons.filter(Cause.isDieReason).map((reason) => reason.defect), [
          denied,
          cleanup
        ])
        assert.isFalse(Cause.hasFails(exit.cause))
        assert.isFalse(Cause.hasInterrupts(exit.cause))
      }

      assert.strictEqual(yield* (yield* MemoryFileSystem.bindCaller(caller)).readFileString("/copy/a"), "a")
    }).pipe(Effect.provide(NodeCrypto.layer)))

  it.effect("copy preserves raw names, dangling link aliases, and nanosecond timestamps", () =>
    Effect.gen(function*() {
      const { caller } = yield* setup()
      const raw = yield* BytePath.fromBytes(new Uint8Array([0xff]))
      const base = yield* caller.openDirectory("/source")
      const target = Vfs.Target.Path({ path: raw, relativeTo: base, followFinalSymlink: false })
      yield* caller.symlink(yield* BytePath.fromBytes(new Uint8Array([0xfe])), target)
      yield* caller.chmod(target, 0o751)
      yield* caller.link(target, "/source/alias")
      yield* caller.utimes(target, {
        access: { kind: "value", nanoseconds: 123n },
        modification: { kind: "value", nanoseconds: 456n }
      })
      const fs = yield* MemoryFileSystem.bindCaller(caller)
      yield* fs.copy("/source", "/copy", { preserveTimestamps: true })

      const copied = Vfs.Target.Path({
        path: raw,
        relativeTo: yield* caller.openDirectory("/copy"),
        followFinalSymlink: false
      })

      const metadata = yield* caller.stat(copied)
      assert.strictEqual(
        metadata.ino,
        (yield* caller.stat(Vfs.Target.Path({ path: "/copy/alias", followFinalSymlink: false }))).ino
      )
      assert.strictEqual(metadata.mode, 0o751)
      assert.strictEqual(metadata.atimeNs, 123n)
      assert.strictEqual(metadata.mtimeNs, 456n)
      assert.deepStrictEqual(yield* caller.readLink(copied), new Uint8Array([0xfe]))
    }).pipe(Effect.provide(NodeCrypto.layer)))

  for (const replaced of ["root", "child"] as const) {
    it.effect(`copy cleanup preserves a ${replaced} replacement made after the removal walk observes it`, () =>
      Effect.gen(function*() {
        const { caller, failing } = yield* setup()
        const fs = yield* MemoryFileSystem.bindCaller(failing)
        let reached = false

        const beforeTreeRemoval = Effect.gen(function*() {
          if (reached) return
          reached = true
          const path = replaced === "root" ? "/copy" : "/copy/a"
          yield* caller.rename(path, "/moved")

          if (replaced === "root") {
            yield* caller.mkdir(path)
            yield* caller.writeFile(`${path}/keep`, text.encode("replacement"), {
              access: "write",
              create: "exclusive"
            })
          } else yield* caller.writeFile(path, text.encode("replacement"), { access: "write", create: "exclusive" })
        }).pipe(Effect.orDie)

        const exit = yield* Effect.exit(
          fs.copy("/source", "/copy").pipe(
            Effect.provideService(removalSeam, {
              afterSubscribe: Effect.void,
              betweenSnapshotAndSummary: Effect.void,
              beforeTreeRemoval
            })
          )
        )

        assert.isTrue(reached)
        assert.isTrue(Exit.isFailure(exit))

        if (Exit.isFailure(exit)) assert.isTrue(Cause.hasDies(exit.cause))
        const view = yield* MemoryFileSystem.bindCaller(caller)
        assert.strictEqual(yield* view.readFileString(replaced === "root" ? "/copy/keep" : "/copy/a"), "replacement")
        assert.strictEqual(yield* view.readFileString(replaced === "root" ? "/moved/a" : "/moved"), "a")
      }).pipe(Effect.provide(NodeCrypto.layer)))
  }

  it.effect("copy cleanup removes concurrent additions listed inside its owned root", () =>
    Effect.gen(function*() {
      const { caller, failing } = yield* setup()

      const fs = yield* MemoryFileSystem.bindCaller({
        ...failing,
        readFile: (target) =>
          failing.readFile(target).pipe(Effect.tapError(() =>
            caller.writeFile("/copy/addition", text.encode("new"), { access: "write", create: "exclusive" })
          ))
      })

      assert.isTrue(Result.isFailure(yield* Effect.result(fs.copy("/source", "/copy"))))
      assert.isFalse(yield* fs.exists("/copy"))
    }).pipe(Effect.provide(NodeCrypto.layer)))

  it.effect("copy completes restrictive directory metadata before a late interruption takes effect", () =>
    Effect.gen(function*() {
      const { caller } = yield* setup()
      yield* caller.mkdir("/source/nested", { mode: 0o555 })
      yield* caller.chmod("/source", 0o555)
      const waiting = yield* Deferred.make<void>()
      const resume = yield* Deferred.make<void>()

      const fs = yield* MemoryFileSystem.bindCaller({
        ...caller,
        chmod: Function.dual(2, (target: Vfs.TargetInput, mode: number) =>
          Effect.gen(function*() {
            yield* caller.chmod(target, mode)

            if (mode === 0o555 && target === (yield* caller.lookup("/copy"))) {
              yield* Deferred.succeed(waiting, undefined)
              yield* Deferred.await(resume)
            }
          }))
      })

      const fiber = yield* Effect.forkChild(fs.copy("/source", "/copy"))
      yield* Deferred.await(waiting)
      const interrupting = yield* Effect.forkChild(Fiber.interrupt(fiber), { startImmediately: true })
      yield* Deferred.succeed(resume, undefined)
      yield* Fiber.join(interrupting)
      const exit = yield* Fiber.await(fiber)
      assert.isTrue(Exit.isFailure(exit))

      if (Exit.isFailure(exit)) assert.isTrue(Cause.hasInterrupts(exit.cause))
      assert.strictEqual((yield* fs.stat("/copy")).mode & 0o777, 0o555)
      assert.strictEqual((yield* fs.stat("/copy/nested")).mode & 0o777, 0o555)
      assert.strictEqual(yield* fs.readFileString("/copy/a"), "a")
    }).pipe(Effect.provide(NodeCrypto.layer)))

  it.effect("copy overwrites root and dot-ending directory destinations", () =>
    Effect.gen(function*() {
      for (const destination of ["/", "/destination/.", "/destination/child/.."]) {
        const { caller } = yield* setup()
        yield* caller.mkdir("/destination/child", { recursive: true })
        const fs = yield* MemoryFileSystem.bindCaller(caller)
        yield* fs.copy("/source", destination, { overwrite: true })
        const prefix = destination === "/" ? "" : "/destination"
        assert.strictEqual(yield* fs.readFileString(`${prefix}/a`), "a")
        assert.strictEqual(yield* fs.readFileString(`${prefix}/b`), "b")
      }
    }).pipe(Effect.provide(NodeCrypto.layer)))

  it.effect("copy cleanup preserves a regular-file replacement installed after the atomic write", () =>
    Effect.gen(function*() {
      const { caller } = yield* setup()
      yield* caller.writeFile("/source-file", text.encode("original"), { access: "write", create: "exclusive" })

      const fs = yield* MemoryFileSystem.bindCaller({
        ...caller,
        writeFile: Function.dual(
          3,
          (target: Vfs.EntryInput, bytes: Uint8Array, options: Vfs.WriteFileOptions) =>
            caller.writeFile(target, bytes, options).pipe(Effect.tap(() =>
              Effect.gen(function*() {
                yield* caller.rename("/copy", "/moved")
                yield* caller.writeFile("/copy", text.encode("replacement"), { access: "write", create: "exclusive" })
              })
            ))
        ),
        utimes: Function.dual(2, (_target: Vfs.TargetInput, _times: Vfs.Times) => Effect.fail(denied))
      })

      assert.isTrue(
        Result.isFailure(yield* Effect.result(fs.copy("/source-file", "/copy", { preserveTimestamps: true })))
      )
      assert.strictEqual(yield* fs.readFileString("/copy"), "replacement")
      assert.strictEqual(yield* fs.readFileString("/moved"), "original")
    }).pipe(Effect.provide(NodeCrypto.layer)))

  it.effect("copy restores a created directory mode when opening it is denied by the caller umask", () =>
    Effect.gen(function*() {
      const volume = yield* Vfs.make()
      const admin = yield* volume.caller()
      yield* admin.chmod("/", 0o777)
      yield* admin.mkdir("/source", { mode: 0o555 })

      const caller = yield* volume.caller({
        identity: { uid: 1000, gid: 1000, groups: [], privileged: false },
        umask: 0o100
      })

      const fs = yield* MemoryFileSystem.bindCaller(caller)
      assert.isTrue(Result.isFailure(yield* Effect.result(fs.copy("/source", "/copy", { overwrite: true }))))
      assert.strictEqual((yield* admin.stat("/copy")).mode, 0o555)
    }).pipe(Effect.provide(NodeCrypto.layer)))

  for (const nested of [false, true]) {
    for (const overwrite of [false, true]) {
      it.effect(`copy preserves an empty ${nested ? "descendant" : "root"} link target with overwrite ${overwrite}`, () =>
        Effect.gen(function*() {
          const { caller } = yield* setup()
          const source = nested ? "/source/empty" : "/source-link"
          yield* caller.symlink("", source)
          const target = nested ? "/copy/empty" : "/copy"

          if (overwrite) {
            if (nested) yield* caller.mkdir("/copy")
            yield* caller.writeFile(target, text.encode("old"), { access: "write", create: "exclusive" })
          }

          const fs = yield* MemoryFileSystem.bindCaller(caller)
          yield* fs.copy(nested ? "/source" : source, "/copy", { overwrite })
          assert.strictEqual(yield* fs.readLink(target), "")
        }).pipe(Effect.provide(NodeCrypto.layer)))
    }
  }
})

describe("borrowed caller filesystem", () => {
  it.layer(NodeCrypto.layer)((it) => {
    it.effect("preserves confinement, cwd, and umask without adding tmp", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.fromFixture({
          entries: [{ kind: "directory", path: "/tenant" }, { kind: "directory", path: "/tenant/work" }]
        })

        const owner = yield* volume.caller({ umask: 0o077 })
        const confined = yield* owner.withRoot("/tenant")
        const caller = yield* confined.withDirectory("/work")
        const fs = yield* MemoryFileSystem.bindCaller(caller)
        yield* fs.writeFileString("relative", "inside")
        assert.strictEqual(yield* fs.readFileString("/work/relative"), "inside")
        assert.strictEqual((yield* owner.stat("/tenant/work/relative")).mode & 0o777, 0o600)
        assert.strictEqual((yield* Effect.flip(fs.makeTempDirectory())).reason._tag, "NotFound")
        assert.isFalse(yield* fs.exists("/tmp"))
      }))

    it.effect("cleans the original temporary directory after rename without deleting its replacement", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.fromFixture({
          entries: [{ kind: "directory", path: "/tenant" }, { kind: "directory", path: "/tenant/tmp" }]
        })

        const owner = yield* volume.caller()
        const fs = yield* MemoryFileSystem.bindCaller(yield* owner.withRoot("/tenant"))
        let original = ""
        yield* Effect.scoped(Effect.gen(function*() {
          original = yield* fs.makeTempDirectoryScoped()
          yield* fs.rename(original, "/moved")
          yield* fs.makeDirectory(original)
          yield* fs.writeFileString(`${original}/replacement`, "keep")
        }))
        assert.isFalse(yield* fs.exists("/moved"))
        assert.strictEqual(yield* fs.readFileString(`${original}/replacement`), "keep")
      }))

    it.effect("retries cleanup when a rename and replacement race conditional removal", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.fromFixture({
          entries: [
            { kind: "directory", path: "/tenant" },
            { kind: "directory", path: "/tenant/tmp" }
          ]
        })

        const owner = yield* volume.caller()
        const caller = yield* owner.withRoot("/tenant")
        let temporary = ""
        let raced = false

        // SAFETY: Delegation preserves both remove overloads; force controls the underlying result exactly as before.
        const remove = ((entry: Vfs.EntryInput, options?: Vfs.RemoveOptions) =>
          Effect.gen(function*() {
            if (!raced) {
              raced = true
              yield* owner.rename(`/tenant${temporary}`, "/tenant/moved")
              yield* owner.mkdir(`/tenant${temporary}`)
            }

            return yield* caller.remove(entry, options ?? {})
          })) as Vfs.Caller["remove"]

        const fs = yield* MemoryFileSystem.bindCaller({ ...caller, remove })
        yield* Effect.scoped(Effect.gen(function*() {
          temporary = yield* fs.makeTempDirectoryScoped()
        }))
        assert.isFalse(yield* fs.exists("/moved"))
        assert.isTrue(yield* fs.exists(temporary))
      }))

    it.effect("leaves a temporary alone after a trusted move outside its root", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.fromFixture({
          entries: [{ kind: "directory", path: "/tenant" }, { kind: "directory", path: "/tenant/tmp" }]
        })

        const owner = yield* volume.caller()
        const fs = yield* MemoryFileSystem.bindCaller(yield* owner.withRoot("/tenant"))
        yield* Effect.scoped(Effect.gen(function*() {
          const path = yield* fs.makeTempDirectoryScoped()
          yield* owner.rename(`/tenant${path}`, "/outside")
        }))
        assert.strictEqual((yield* owner.stat("/outside")).kind, "directory")
      }))

    it.effect("keeps directory copy and glob inside the borrowed root", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.fromFixture({
          entries: [
            { kind: "directory", path: "/tenant" },
            { kind: "directory", path: "/tenant/source" },
            { kind: "file", path: "/tenant/source/file.ts", bytes: new TextEncoder().encode("inside") },
            { kind: "file", path: "/file.ts", bytes: new TextEncoder().encode("outside") }
          ]
        })

        const owner = yield* volume.caller()
        const fs = yield* MemoryFileSystem.bindCaller(yield* owner.withRoot("/tenant"))
        yield* fs.copy("/source", "/copy")
        assert.strictEqual(yield* fs.readFileString("/copy/file.ts"), "inside")
        assert.deepStrictEqual(yield* fs.glob("**/*.ts", { root: "/" }), ["copy/file.ts", "source/file.ts"])
        assert.strictEqual((yield* Effect.flip(fs.readFile("/../../file.ts"))).reason._tag, "NotFound")
        assert.strictEqual(new TextDecoder().decode(yield* owner.readFile("/file.ts")), "outside")
      }))

    it.effect("translates failures that occur while consuming a caller watch", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.make()
        const caller = yield* volume.caller()

        const fs = yield* MemoryFileSystem.bindCaller({
          ...caller,
          watch: () => Effect.succeed(Stream.fail(VfsError.make({ code: "ClosedCaller", operation: "watch" })))
        })

        const failure = yield* Effect.flip(Stream.runDrain(fs.watch("/")))
        assert.strictEqual(failure._tag, "PlatformError")
        assert.strictEqual(failure.reason._tag, "BadResource")
      }))
  })
})

const encode = new TextEncoder()

describe("filesystem adapter compatibility", () => {
  it.layer(NodeCrypto.layer)((it) => {
    it.effect("includes hidden entries when the path filter enables dot matching", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        yield* fs.writeFileString("/.hidden", "x")
        assert.deepStrictEqual(yield* fs.glob(PathFilter.select("*", { dot: true })), [".hidden", "tmp"])
        assert.deepStrictEqual(yield* fs.glob("*"), ["tmp"])
      }))
    it.effect("rejects final links while following parent links", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.make()
        const fs = yield* MemoryFileSystem.bind(volume)
        yield* fs.makeDirectory("/directory")
        yield* fs.writeFileString("/directory/file", "original")
        yield* fs.symlink("directory", "/parent")
        yield* fs.symlink("directory/file", "/link")
        yield* fs.symlink("missing", "/dangling")
        assert.strictEqual((yield* fs.stat("/link")).type, "File")
        yield* Effect.flip(fs.open("/link", { flag: "w", noFollow: true }))
        yield* Effect.flip(fs.open("/dangling", { flag: "w", noFollow: true }))
        assert.strictEqual(yield* fs.readFileString("/directory/file"), "original")
        assert.isFalse(yield* fs.exists("/missing"))
        const handle = yield* fs.open("/parent/file", { noFollow: true })
        assert.strictEqual((yield* handle.stat).type, "File")
      }))
    it.effect("should enforce all requested access permissions for a nonprivileged caller", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.fromFixture({
          entries: [{ kind: "file", path: "/file", bytes: encode.encode("x"), metadata: { mode: 0o444 } }]
        })

        const fs = yield* MemoryFileSystem.bind(volume, { identity: { uid: 1, gid: 1, groups: [], privileged: false } })
        yield* fs.access("/file")
        yield* fs.access("/file", { readable: true })

        for (const options of [{ writable: true }, { readable: true, writable: true }]) {
          const error = yield* Effect.flip(fs.access("/file", options))
          assert.strictEqual(error.reason._tag, "PermissionDenied")
        }

        yield* fs.access("/file", { readable: false, writable: false })
        const missing = yield* Effect.flip(fs.access("/missing"))
        assert.strictEqual(missing.reason._tag, "NotFound")
      }))
    it.effect("should signal readiness after registration and buffer immediate mutations", () =>
      Effect.gen(function*() {
        const fs = yield* MemoryFileSystem.make
        const ready = yield* Deferred.make<void>()
        let called = 0

        const watch = fs.watch("/", {
          onReady: () => {
            called++
            Deferred.doneUnsafe(ready, Effect.void)
          }
        })

        assert.strictEqual(called, 0)
        const fiber = yield* Effect.forkChild(Stream.runCollect(Stream.take(watch, 1)))
        yield* Deferred.await(ready)
        yield* fs.writeFileString("/new", "x")
        const events = yield* Fiber.join(fiber)
        assert.deepStrictEqual(events, [{ _tag: "Create", path: "/new" }])
        assert.strictEqual(called, 1)

        const error = yield* Effect.flip(Stream.runDrain(fs.watch("/absent", {
          onReady: () => {
            called++
          }
        })))

        assert.strictEqual(error.reason._tag, "NotFound")
        assert.strictEqual(called, 1)
      }))
    it.effect("should report a stale entry before a later invalid byte name in the same listing", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.make()
        const caller = yield* volume.caller()
        yield* caller.writeFile("/kept", encode.encode("kept"), { access: "write", create: "exclusive" })
        yield* caller.writeFile("/removed", encode.encode("removed"), { access: "write", create: "exclusive" })
        const invalid = yield* Vfs.pathFromBytes(Uint8Array.of(47, 255))
        yield* caller.writeFile(invalid, new Uint8Array(), { access: "write", create: "exclusive" })

        const fs = yield* MemoryFileSystem.bindCaller({
          ...caller,
          readDirectory: (target) => caller.readDirectory(target).pipe(Effect.tap(() => caller.unlink("/removed")))
        })

        const error = yield* Effect.flip(fs.glob("*"))
        assert.strictEqual(error.reason._tag, "BadResource")
        assert.strictEqual(error.reason.description, "StaleReference")
        assert.deepStrictEqual(yield* caller.readFile("/kept"), encode.encode("kept"))
      }))

    for (const invalidation of ["closed", "deleted"] as const) {
      it.effect(`should fail glob when a borrowed confined caller is ${invalidation}`, () =>
        Effect.gen(function*() {
          const volume = yield* Vfs.make()
          const admin = yield* volume.caller()
          yield* admin.mkdir("/root")
          const scope = yield* Scope.make()
          const caller = yield* admin.withRoot("/root").pipe(Effect.provideService(Scope.Scope, scope))
          const fs = yield* MemoryFileSystem.bindCaller(caller)

          if (invalidation === "closed") yield* Scope.close(scope, Exit.void)
          else yield* admin.rmdir("/root")
          const result = yield* Effect.flip(fs.glob("**"))
          assert.strictEqual(result.reason._tag, "BadResource")
          assert.strictEqual(result.reason.description, "ClosedCaller")
          yield* Scope.close(scope, Exit.void)
        }))
    }
  })
})

// Effect's platform-neutral services, without a Node or Bun platform layer.
const memory = MemoryFileSystem.layer.pipe(
  Layer.provide(Layer.mergeAll(Digest.layerWebCrypto, SecureRandom.layerWebCrypto))
)

describe("crypto services", () => {
  it.layer(memory)((it) => {
    it.effect("should build the FileSystem service when only WebCrypto Digest and SecureRandom are provided", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem

        yield* fs.writeFileString("/greeting", "héllo 🌍")

        assert.strictEqual(yield* fs.readFileString("/greeting"), "héllo 🌍")
      }))
  })
})

describe("Construction call styles", () => {
  const fixture: Vfs.Fixture = { entries: [{ kind: "file", path: "/file", bytes: Uint8Array.of(7) }] }

  const volumeOptions: Vfs.VolumeOptions = { maxBytes: ByteSize.kibibytes(4) }

  const callerOptions: Vfs.RootCallerOptions = { umask: 0o077 }

  it.layer(NodeCrypto.layer)((it) => {
    it.effect("should use the requested caller mask when binding with either call style", () =>
      Effect.gen(function*() {
        const volume = yield* Vfs.fromFixture(fixture)

        const binds = [
          MemoryFileSystem.bind(volume),
          MemoryFileSystem.bind(volume, undefined),
          MemoryFileSystem.bind(volume, callerOptions),
          MemoryFileSystem.bind()(volume),
          MemoryFileSystem.bind(undefined)(volume),
          MemoryFileSystem.bind(callerOptions)(volume)
        ]

        const caller = yield* volume.caller()

        for (const [index, bind] of binds.entries()) {
          const fs = yield* bind
          assert.deepStrictEqual(yield* fs.readFile("/file"), Uint8Array.of(7))
          yield* fs.writeFileString(`/new-${index}`, "hello")
          assert.strictEqual((yield* caller.stat(`/new-${index}`)).mode, index === 2 || index === 5 ? 0o600 : 0o644)
        }
      }))

    it.effect("should build isolated fixture layers when volume and caller options are partially applied", () =>
      Effect.gen(function*() {
        const layers = [
          MemoryFileSystem.layerFromFixture(fixture),
          MemoryFileSystem.layerFromFixture(fixture, undefined),
          MemoryFileSystem.layerFromFixture(fixture, volumeOptions),
          MemoryFileSystem.layerFromFixture(fixture, volumeOptions, callerOptions),
          MemoryFileSystem.layerFromFixture()(fixture),
          MemoryFileSystem.layerFromFixture(undefined)(fixture),
          MemoryFileSystem.layerFromFixture(volumeOptions)(fixture),
          MemoryFileSystem.layerFromFixture(volumeOptions, callerOptions)(fixture),
          MemoryFileSystem.layerFromFixture(undefined, callerOptions)(fixture)
        ]

        const read = Effect.gen(function*() {
          const fs = yield* FileSystem.FileSystem
          assert.deepStrictEqual(yield* fs.readFile("/file"), Uint8Array.of(7))
          assert.isFalse(yield* fs.exists("/new"))
          yield* fs.writeFileString("/new", "hello")
        })

        for (const layer of layers) {
          yield* read.pipe(Effect.provide(layer))
        }
      }))
  })
})
