import { TreeTransfer } from "@effect-vfs/memory"
import * as BunCrypto from "@effect/platform-bun/BunCrypto"
import * as BunFileSystem from "@effect/platform-bun/BunFileSystem"
import { assert, describe, it } from "@effect/vitest"
import { ByteSize, Effect, FileSystem, Layer, Stream } from "effect"
import { readPackageTree } from "../src/packageTree.ts"

describe("installed package fixture", () => {
  it.layer(Layer.merge(BunFileSystem.layer, BunCrypto.layer))((it) => {
    it.effect("retains hard links when the first name is inside nested dependencies", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        const root = yield* fs.makeTempDirectoryScoped()
        yield* fs.makeDirectory(`${root}/node_modules`)
        yield* fs.makeDirectory(`${root}/src`)
        yield* fs.writeFileString(`${root}/node_modules/first`, "content")
        yield* fs.link(`${root}/node_modules/first`, `${root}/src/z`)
        yield* fs.link(`${root}/src/z`, `${root}/src/a`)
        yield* fs.symlink("src/a", `${root}/link`)

        const visited: Array<string> = []

        const observed: FileSystem.FileSystem = {
          ...fs,
          lstat: (path) => {
            visited.push(path)

            return fs.lstat(path)
          },
          readDirectory: (path) => {
            visited.push(path)

            return fs.readDirectory(path)
          },
          open: (path, options) => {
            visited.push(path)

            return fs.open(path, options)
          }
        }

        const entries = yield* Stream.runCollect(readPackageTree(observed, root))
        const volume = yield* TreeTransfer.toVolume(Stream.fromIterable(entries))
        const caller = yield* volume.caller()
        assert.deepStrictEqual(yield* caller.readFile("/src/z"), new TextEncoder().encode("content"))
        assert.deepStrictEqual(entries.map((entry) => [entry.path, entry.kind]), [
          ["/", "directory"],
          ["/src", "directory"],
          ["/src/a", "file"],
          ["/src/z", "hardLink"]
        ])
        assert.strictEqual(yield* caller.lookup("/src/a"), yield* caller.lookup("/src/z"))
        assert.isFalse(
          visited.some((path) => path === `${root}/node_modules` || path.startsWith(`${root}/node_modules/`))
        )

        const all = yield* Stream.runCollect(TreeTransfer.fromFileSystem(fs, root))
        const alias = all.find((entry) => entry.path === "/src/a")
        assert.strictEqual(alias?.kind === "hardLink" && alias.target, "/node_modules/first")
      }))

    it.effect("skips an oversized excluded file and enforces the limit after it moves into the selection", () =>
      Effect.gen(function*() {
        const fs = yield* FileSystem.FileSystem
        const root = yield* fs.makeTempDirectoryScoped()
        yield* fs.makeDirectory(`${root}/src/node_modules`, { recursive: true })
        const oversized = `${root}/src/node_modules/oversized`
        yield* fs.writeFile(oversized, new Uint8Array(0))
        yield* fs.truncate(
          oversized,
          Number(ByteSize.toBigInt(TreeTransfer.TreeTransferLimits.default.maxFileBytes)) + 1
        )
        yield* Stream.runDrain(readPackageTree(fs, root))
        yield* fs.rename(oversized, `${root}/src/oversized`)
        const failure = yield* Effect.flip(Stream.runDrain(readPackageTree(fs, root)))
        assert.instanceOf(failure, TreeTransfer.TransferError)

        if (failure instanceof TreeTransfer.TransferError) {
          assert.strictEqual(failure.code, "LimitExceeded")
          assert.strictEqual(failure.field, "maxFileBytes")
          assert.strictEqual(failure.path, "/src/oversized")
        }
      }))
  })
})
