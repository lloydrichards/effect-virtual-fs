/* eslint-disable effecttsgo/node-builtin-import -- The workbench binds a native Node HTTP server. */
import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer"
import * as NodeRuntime from "@effect/platform-node/NodeRuntime"
import * as Config from "effect/Config"
import * as Data from "effect/Data"
import * as Deferred from "effect/Deferred"
import * as Effect from "effect/Effect"
import * as HttpRouter from "effect/http/HttpRouter"
import * as HttpServerRequest from "effect/http/HttpServerRequest"
import * as HttpServerResponse from "effect/http/HttpServerResponse"
import * as Layer from "effect/Layer"
import * as RpcSerialization from "effect/rpc/RpcSerialization"
import * as RpcServer from "effect/rpc/RpcServer"
import { createServer } from "node:http"
import { fileURLToPath } from "node:url"
import type { Plugin, PreviewServer, ViteDevServer } from "vite"
import { Workbench } from "./coordinator.ts"
import { WorkbenchRpc } from "./domain.ts"

class ServerStartupError extends Data.TaggedError("ServerStartupError")<{
  readonly cause: unknown
}> {}

const appRoot = fileURLToPath(new URL("../../", import.meta.url))

const production = process.argv.includes("--production")

const startVite = <A>(start: () => Promise<A>) =>
  Effect.tryPromise({ try: start, catch: (cause) => new ServerStartupError({ cause }) })

const closeVite = (server: PreviewServer | ViteDevServer) => Effect.promise(() => server.close())

const handlers = WorkbenchRpc.toLayer(
  Effect.map(Workbench, (workspace) => WorkbenchRpc.of({ command: workspace.command }))
)

const program = Effect.gen(function*() {
  const port = yield* Config.Number("PORT").pipe(Config.withDefault(4310))
  const apiPort = port + 2
  const origin = `http://127.0.0.1:${port}`
  const vite = yield* startVite(() => import("vite"))
  const listen = { host: "127.0.0.1", port, strictPort: true, proxy: { "/rpc": `http://127.0.0.1:${apiPort}` } }
  const stopping = yield* Deferred.make<void>()
  const released = yield* Deferred.make<void>()
  let serving = false

  // Vite can exit the process after its own SIGTERM or stdin handler finishes.
  const waitForWorkbench = () => {
    if (!serving) return

    return Effect.runPromise(Deferred.succeed(stopping, undefined).pipe(Effect.andThen(Deferred.await(released))))
  }

  const shutdown: Plugin = {
    name: "workbench-shutdown",
    closePreviewServer: waitForWorkbench,
    closeServer: ({ reason }) => reason === "close" ? waitForWorkbench() : undefined
  }

  if (production) {
    yield* Effect.acquireRelease(
      startVite(() => vite.preview({ root: appRoot, preview: listen, plugins: [shutdown] })),
      closeVite
    )
  } else {
    const server = yield* Effect.acquireRelease(
      startVite(() => vite.createServer({ root: appRoot, server: listen, plugins: [shutdown] })),
      closeVite
    )

    yield* startVite(() => server.listen())
  }

  const guard = HttpRouter.middleware((next) =>
    Effect.gen(function*() {
      const request = yield* HttpServerRequest.HttpServerRequest

      if (request.headers["origin"] && request.headers["origin"] !== origin) {
        return HttpServerResponse.empty({ status: 403 })
      }

      return yield* next
    })
  ).layer

  const api = RpcServer.layerHttp({ group: WorkbenchRpc, path: "/rpc", protocol: "http" }).pipe(
    Layer.provide(handlers),
    Layer.provide(Workbench.layer),
    Layer.provide(RpcSerialization.layerNdjson),
    Layer.provide(guard)
  )

  // Scope finalizers run in reverse order. Release Vite's hooks after the RPC layer
  // and its worker are down, before our own finalizer awaits server.close().
  yield* Effect.addFinalizer(() => Deferred.succeed(released, undefined))
  serving = true
  yield* Layer.build(
    HttpRouter.serve(api).pipe(Layer.provide(NodeHttpServer.layer(createServer, { port: apiPort, host: "127.0.0.1" })))
  )
  yield* Effect.log(`TypeScript workbench · ${origin}`)
  process.send?.("ready")

  return yield* Deferred.await(stopping)
})

NodeRuntime.runMain(Effect.scoped(program))
