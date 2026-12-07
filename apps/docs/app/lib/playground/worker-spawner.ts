import { Effect, Layer } from "effect"
import * as WorkerPlatform from "effect/workers/Worker"
import { PlaygroundError } from "./error"

export const workspaceWorkerSpawner = (create: () => Worker) =>
  Layer.effect(
    WorkerPlatform.Spawner,
    Effect.gen(function*() {
      // Allocate the first worker here so a blocked constructor reaches the Playground as a typed startup error.
      let worker = yield* Effect.try({ try: create, catch: PlaygroundError.fromCause })
      yield* Effect.addFinalizer(() => Effect.sync(() => worker.terminate()))
      let started = false

      return () => {
        if (started) {
          worker.terminate()
          worker = create()
        }

        started = true

        return worker
      }
    })
  )
