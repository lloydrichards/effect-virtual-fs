import { TreeTransfer } from "@effect-vfs/memory"
import { BunRuntime, BunServices } from "@effect/platform-bun"
import { Clock, Console, Effect, FileSystem, Path, Predicate, Stream } from "effect"
import { deepStrictEqual } from "node:assert/strict"
import { readPackageTree } from "../src/packageTree.ts"

// Baseline from the package measurement before source pruning.
const afterTraversal = (fs: FileSystem.FileSystem, root: string) =>
  TreeTransfer.fromFileSystem(fs, root, { unsupported: "skip", onSkip: () => Effect.void }).pipe(
    Stream.filter((entry) =>
      entry.kind !== "symlink" && (!Predicate.isString(entry.path) || !entry.path.split("/").includes("node_modules"))
    )
  )

const readers = { afterTraversal, beforeTraversal: readPackageTree }

const order = ["afterTraversal", "beforeTraversal"] as const

const benchmark = Effect.gen(function*() {
  const host = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const temporary = yield* host.makeTempDirectoryScoped({ prefix: "evfs-pruning-" })
  const control = path.join(temporary, "control")
  const nested = path.join(temporary, "nested")
  const payload = new Uint8Array(4096)

  const createFiles = Effect.fnUntraced(function*(directory: string, count: number) {
    yield* host.makeDirectory(directory, { recursive: true })

    for (let index = 0; index < count; index++) yield* host.writeFile(path.join(directory, `file-${index}.js`), payload)
  })

  for (const tree of [control, nested]) {
    for (let index = 0; index < 16; index++) yield* createFiles(path.join(tree, "src", `module-${index}`), 8)
  }

  for (let index = 0; index < 8; index++) {
    for (let child = 0; child < 8; child++) {
      yield* createFiles(path.join(nested, "src", `module-${index}`, "node_modules", `pkg-${child}`, "dist"), 16)
    }
  }

  const installed = yield* Effect.forEach(
    ["effect", "vite", "rolldown"],
    (name) => path.fromFileUrl(new URL(import.meta.resolve(`${name}/package.json`))).pipe(Effect.map(path.dirname))
  )

  for (const [workload, roots] of Object.entries({ installed, nested: [nested], control: [control] })) {
    const collect = (fs: FileSystem.FileSystem, name: typeof order[number]) =>
      Effect.forEach(roots, (root) => Stream.runCollect(readers[name](fs, root)))

    // A first read can change access times under relatime. Warm before comparing complete entries.
    yield* collect(host, "afterTraversal")

    const operations = []
    let expected: ReadonlyArray<ReadonlyArray<TreeTransfer.Entry>> | undefined

    for (const name of order) {
      const calls = { reader: name, listings: 0, opens: 0, lstats: 0 }

      const entries = yield* collect({
        ...host,
        readDirectory: (location) => {
          calls.listings++

          return host.readDirectory(location)
        },
        open: (location, options) => {
          calls.opens++

          return host.open(location, options)
        },
        lstat: (location) => {
          calls.lstats++

          return host.lstat(location)
        }
      }, name)

      if (expected === undefined) expected = entries
      else deepStrictEqual(entries, expected)
      operations.push(calls)
    }

    const milliseconds: Record<typeof order[number], Array<number>> = { afterTraversal: [], beforeTraversal: [] }

    for (let pair = 0; pair < 8; pair++) {
      for (const name of pair % 2 === 0 ? order : order.toReversed()) {
        const start = yield* Clock.monotonicTimeNanos
        yield* collect(host, name)
        const elapsed = (yield* Clock.monotonicTimeNanos) - start
        milliseconds[name].push(Number((Number(elapsed) / 1_000_000).toFixed(2)))
      }
    }

    yield* Console.log({ workload, runtime: Bun.version, operations, milliseconds })
  }
})

benchmark.pipe(Effect.scoped, Effect.provide(BunServices.layer), BunRuntime.runMain)
