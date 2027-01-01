import { LiveVolume, VirtualFileSystem as Vfs } from "@effect-vfs/core"
import * as R2LiveImageStore from "@effect-vfs/persistence/R2LiveImageStore"
import * as BrowserCrypto from "@effect/platform-browser/BrowserCrypto"
import { assert, describe, it } from "@effect/vitest"
import * as ByteSize from "effect/ByteSize"
import * as Effect from "effect/Effect"
import * as HttpEffect from "effect/http/HttpEffect"
import * as Layer from "effect/Layer"
import * as Logger from "effect/Logger"
import * as Redacted from "effect/Redacted"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as TestClock from "effect/testing/TestClock"
import { keyFor, Notebook, NotebookR2, type NotebookR2Client, NotebookService } from "../src/notebook.js"

import { notebookFetch } from "../src/notebook-worker.js"

const remote = () => {
  let record: { bytes: Uint8Array; etag: string; generation: string; digest: string } | null = null
  let version = 0
  let deleteAfterRead = false
  let failRemove = false
  let writes = 0
  let failAt = Infinity

  const client: NotebookR2Client = {
    read: () =>
      Effect.sync(() => {
        const snapshot = record === null ? null : { ...record, bytes: new Uint8Array(record.bytes) }

        if (deleteAfterRead) record = null

        return snapshot
      }),
    write: (_key, bytes, generation, digest, condition) =>
      Effect.suspend(() => {
        if ("ifNoneMatch" in condition ? record !== null : record?.etag !== condition.ifMatch) {
          return Effect.succeed(null)
        }

        writes++

        if (writes === failAt) return Effect.fail(new Vfs.VfsError({ code: "Storage", operation: "TestStore" }))

        const etag = `"${++version}"`
        record = { bytes: new Uint8Array(bytes), etag, generation, digest }

        return Effect.succeed({ etag })
      }),
    remove: () =>
      Effect.suspend(() => {
        if (failRemove) return Effect.fail(new Vfs.VfsError({ code: "Storage", operation: "TestStore" }))
        record = null

        return Effect.void
      })
  }

  return {
    client,
    deleteAfterNextRead: () => {
      deleteAfterRead = true
    },
    exists: () => record !== null,
    writes: () => writes,
    failOnWrite: (number: number) => {
      failAt = number
    },
    failOnRemove: () => {
      failRemove = true
    }
  }
}

const testLayer = (r2: ReturnType<typeof remote>) =>
  NotebookService.Live.pipe(Layer.provide(Layer.merge(BrowserCrypto.layer, Layer.succeed(NotebookR2, r2.client))))

const openPersistedVolume = (r2: ReturnType<typeof remote>, id: string) => {
  const store = R2LiveImageStore.layer({
    key: keyFor(id),
    maxImageBytes: ByteSize.kilobytes(64),
    durability: "survives-power-loss"
  }).pipe(Layer.provide(Layer.succeed(R2LiveImageStore.Client, r2.client)), Layer.provide(BrowserCrypto.layer))

  return LiveVolume.open({
    maxImageBytes: ByteSize.kilobytes(64),
    volume: {
      maxEntries: 100,
      maxBytes: ByteSize.kilobytes(32),
      maxFileBytes: ByteSize.kilobytes(16),
      maxPathBytes: ByteSize.bytes(1024)
    }
  }).pipe(Effect.provide(Layer.merge(store, BrowserCrypto.layer)))
}

describe("R2 notebook", () => {
  it.effect("should require authorization and reopen a notebook until it is deleted over HTTP", () => {
    const r2 = remote()
    const token = "local-demo-token"
    const fetch = HttpEffect.toWebHandler(notebookFetch(Redacted.make(token)).pipe(Effect.provide(testLayer(r2))))

    const request = (method: string, path: string, authorized = true) =>
      Effect.promise(() =>
        fetch(
          new Request("http://localhost" + path, {
            method,
            headers: authorized ? { authorization: "Bearer " + token } : {}
          })
        )
      )

    return Effect.gen(function*() {
      assert.strictEqual((yield* request("POST", "/notebooks", false)).status, 401)
      assert.isFalse(r2.exists())

      const created = yield* request("POST", "/notebooks")
      assert.strictEqual(created.status, 201)
      const body = yield* Effect.promise<unknown>(() => created.json())
      const notebook = yield* Schema.decodeUnknownEffect(Notebook)(body)
      const path = "/notebooks/" + notebook.id

      const reopened = yield* request("GET", path)
      assert.strictEqual(reopened.status, 200)
      assert.deepStrictEqual(yield* Effect.promise(() => reopened.json()), body)
      assert.deepStrictEqual(notebook.files, ["/published/hello.txt"])
      assert.isTrue(r2.exists())

      assert.strictEqual((yield* request("DELETE", path)).status, 200)
      assert.strictEqual((yield* request("GET", path)).status, 404)
      assert.isFalse(r2.exists())
    })
  })

  it.effect("should log storage errors without putting credentials or notebook IDs in the diagnostic", () =>
    Effect.gen(function*() {
      const r2 = remote()
      r2.failOnRemove()
      const messages: Array<unknown> = []

      const logger = Logger.make(({ message, logLevel }) => {
        if (logLevel === "Error") messages.push(message)
      })

      const handler = notebookFetch(Redacted.make("private-token")).pipe(
        Effect.provide(Layer.merge(testLayer(r2), Logger.layer([logger])))
      )

      const fetch = HttpEffect.toWebHandler(handler)
      const headers = { authorization: "Bearer private-token" }

      const request = new Request("http://localhost/notebooks/11111111-1111-4111-8111-111111111111", {
        method: "DELETE",
        headers
      })

      const response = yield* Effect.promise(() => fetch(request))
      assert.strictEqual(response.status, 500)
      assert.deepStrictEqual(yield* Effect.promise<unknown>(() => response.json()), {
        _tag: "Error",
        error: "operation failed"
      })
      assert.deepStrictEqual(messages, [["Notebook operation failed", "Storage"]])

      r2.failOnWrite(3)

      const create = new Request("http://localhost/notebooks", { method: "POST", headers })
      const failed = yield* Effect.promise(() => fetch(create))
      assert.strictEqual(failed.status, 500)

      const body = yield* Effect.promise<unknown>(() => failed.json())
      assert.deepInclude(body, { _tag: "CreationFailed", error: "creation failed", cleanup: "retry-delete" })
      assert.deepStrictEqual(messages, [
        ["Notebook operation failed", "Storage"],
        ["Notebook creation failed", "OutcomeUnknown", "retry-delete"]
      ])
    }))

  it.effect("should allow reading but deny modification when files are published", () => {
    const r2 = remote()

    return Effect.gen(function*() {
      const notebooks = yield* NotebookService
      const created = yield* notebooks.create

      const id = Result.match(created, {
        onSuccess: (notebook) => notebook.id,
        onFailure: () => assert.fail("creation failed")
      })

      const denied = yield* Effect.scoped(Effect.gen(function*() {
        const volume = yield* openPersistedVolume(r2, id)

        const reader = yield* volume.caller({
          identity: { uid: 2000, gid: 2000, groups: [], privileged: false },
          umask: 0o022
        })

        assert.strictEqual(
          new TextDecoder().decode(yield* reader.readFile("/published/hello.txt")),
          "A virtual file, committed as one R2 image."
        )

        return yield* Effect.flip(reader.writeFile("/published/hello.txt", new TextEncoder().encode("changed"), {
          access: "write",
          truncate: true
        }))
      }))

      assert.strictEqual(denied.code, "AccessDenied")
    }).pipe(Effect.provide(testLayer(r2)))
  })

  it.effect("should remove a partial image when notebook creation fails", () => {
    const r2 = remote()
    r2.failOnWrite(3)

    return Effect.gen(function*() {
      const notebooks = yield* NotebookService
      const result = yield* notebooks.create

      Result.match(result, {
        onFailure: ({ id, cleanup }) => {
          assert.match(id, /^[0-9a-f-]{36}$/)
          assert.strictEqual(cleanup, "removed")
        },
        onSuccess: () => assert.fail("creation should fail")
      })
      assert.isFalse(r2.exists())
    }).pipe(Effect.provide(testLayer(r2)))
  })

  it.effect("should report the image ID when failed creation cannot be cleaned", () => {
    const r2 = remote()
    r2.failOnWrite(3)
    r2.failOnRemove()

    return Effect.gen(function*() {
      const notebooks = yield* NotebookService
      const result = yield* notebooks.create

      Result.match(result, {
        onFailure: ({ id, cleanup }) => {
          assert.match(id, /^[0-9a-f-]{36}$/)
          assert.strictEqual(cleanup, "retry-delete")
        },
        onSuccess: () => assert.fail("creation should fail")
      })
      assert.isTrue(r2.exists())
    }).pipe(Effect.provide(testLayer(r2)))
  })

  it.effect("should leave an image deleted when it disappears during a read", () => {
    const r2 = remote()

    return Effect.gen(function*() {
      const notebooks = yield* NotebookService
      const created = yield* notebooks.create

      const id = Result.match(created, {
        onSuccess: (notebook) => notebook.id,
        onFailure: () => assert.fail("creation failed")
      })

      r2.deleteAfterNextRead()
      // A second on, the reader's access times are due, so the read tries to commit their refresh.
      yield* TestClock.adjust("1 second")

      const reopened = yield* notebooks.read(id)

      assert.strictEqual(reopened, null)
      assert.isFalse(r2.exists())
      assert.strictEqual(yield* notebooks.read(id), null)
    }).pipe(Effect.provide(testLayer(r2)))
  })
})
