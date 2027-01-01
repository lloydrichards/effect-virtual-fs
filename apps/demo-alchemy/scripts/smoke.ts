/* oxlint-disable effecttsgo/global-console, effecttsgo/global-fetch -- This CLI drives independent HTTP requests and reports their results. */
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"
import assert from "node:assert/strict"

const url = Bun.env["NOTEBOOK_URL"]

const token = Bun.env["NOTEBOOK_TOKEN"]

if (!url || !token) throw new Error("NOTEBOOK_URL and NOTEBOOK_TOKEN are required in .env")

const base = `${url.replace(/\/$/, "")}/notebooks`

const authorization = { Authorization: `Bearer ${token}` }

const decodeNotebook = Schema.decodeUnknownEffect(Schema.TaggedStruct("Notebook", {
  id: Schema.String,
  files: Schema.Array(Schema.String),
  content: Schema.String
}))

const readNotebook = (response: Response, expectedStatus: 200 | 201) => {
  assert.equal(response.status, expectedStatus)

  return Effect.runPromise(Effect.promise<unknown>(() => response.json()).pipe(Effect.flatMap(decodeNotebook)))
}

const unauthorized = await fetch(base)

assert.equal(unauthorized.status, 401)

const created = await fetch(base, { method: "POST", headers: authorization })

const notebook = await readNotebook(created, 201)

try {
  assert.deepEqual(notebook.files, ["/published/hello.txt"])

  const reopened = await fetch(`${base}/${notebook.id}`, { headers: authorization })

  assert.deepEqual(await readNotebook(reopened, 200), notebook)
} finally {
  const deleted = await fetch(`${base}/${notebook.id}`, { method: "DELETE", headers: authorization })

  assert.equal(deleted.status, 200)
}

const missing = await fetch(`${base}/${notebook.id}`, { headers: authorization })

assert.equal(missing.status, 404)

console.log("Live Worker check passed: 401, create, reopen, delete, 404")
