import * as BrowserWorker from "@effect/platform-browser/BrowserWorker"
import { Deferred, Effect, Fiber, Layer, Predicate } from "effect"
import type { FromServerEncoded, RequestEncoded } from "effect/rpc/RpcMessage"
import { WorkerPlatform } from "effect/workers/Worker"
import { assert, expect, test } from "vitest"
import { workspaceWorkerSpawner } from "../../app/lib/playground/worker-spawner"

const request = (id: number, tag: string, payload: unknown): RequestEncoded => ({
  _tag: "Request",
  id,
  tag,
  payload,
  headers: []
})

test("a write queued before a worker fails cannot change its replacement workspace", () =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const crash = yield* Effect.acquireRelease(
      Effect.sync(() => URL.createObjectURL(new Blob(["onmessage = () => { throw new Error(\"worker failed\") }"]))),
      (url) => Effect.sync(() => URL.revokeObjectURL(url))
    )

    let first: Worker | undefined
    let replacements = 0

    const spawner = workspaceWorkerSpawner(() => {
      if (!first) {
        first = new Worker(crash)
        first.onerror = (event) => event.preventDefault()

        return first
      }

      replacements++

      const replacement = new Worker(new URL("../../app/lib/playground/workspace.worker.ts", import.meta.url), {
        type: "module"
      })

      // Start the successor with a writable workspace before the transport releases any buffered requests.
      replacement.addEventListener("message", () => {
        replacement.postMessage([0, request(1, "open", { restore: false })])
      }, { once: true })

      return replacement
    })

    yield* Effect.gen(function*() {
      const worker = yield* (yield* WorkerPlatform).spawn<FromServerEncoded, RequestEncoded>(0)

      const failedRun = yield* worker.run(() => Effect.void).pipe(
        Effect.flip,
        Effect.forkChild({ startImmediately: true })
      )

      const file = { role: "editor", path: "/src/value.js" }
      yield* worker.send(request(2, "mutate", { ...file, _tag: "write", text: "stale write" }))
      assert.isDefined(first, "Expected the initial workspace worker to be running")
      first.postMessage("crash")
      const failure = yield* Fiber.join(failedRun)
      expect(failure.reason._tag).toBe("WorkerReceiveError")

      const read = yield* Deferred.make<FromServerEncoded>()
      yield* worker.run((message) =>
        Predicate.isTagged(message, "Exit") && message.requestId === 3 ? Deferred.succeed(read, message) : Effect.void
      ).pipe(Effect.forkScoped({ startImmediately: true }))
      expect(replacements).toBe(1)
      yield* worker.send(request(3, "read", file))
      expect(yield* Deferred.await(read)).toMatchObject({
        exit: { _tag: "Success", value: "export const value = 20\n" }
      })
    }).pipe(Effect.provide(Layer.merge(BrowserWorker.layerPlatform, spawner)))
  }))))
