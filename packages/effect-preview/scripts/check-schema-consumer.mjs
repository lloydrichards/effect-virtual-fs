// Compile the emitted imports, reference definitions and root expression as a package consumer.
/* eslint-disable effecttsgo/node-builtin-import */
import * as PreviewSchema from "@effect-vfs/effect-preview/Schema"
import { Codegen, Schema, SchemaRepresentation } from "effect"
import { execFileSync } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const input = Schema.Struct({ path: PreviewSchema.BytePath, label: Schema.String })

const document = SchemaRepresentation.toRepresentation(input.ast)

const module = new Codegen.Module()

module.addSchemas({ Entry: document.representation }, { references: document.references })

const temporary = await mkdtemp(fileURLToPath(new URL("../.schema-consumer-", import.meta.url)))

try {
  const consumer = join(temporary, "consumer.mts")
  await writeFile(join(temporary, "entry.mts"), module.print())
  await writeFile(
    consumer,
    `import * as BytePath from "@effect-vfs/effect-preview/BytePath"
import { Result, Schema } from "effect"
import assert from "node:assert/strict"
import { Entry } from "./entry.mjs"

const path = Result.getOrThrow(BytePath.fromBytes(Uint8Array.of(47, 255)))
const codec = Schema.toCodecJson(Entry)
const encoded = Result.getOrThrow(Schema.encodeResult(codec)({ path, label: "fixture" }))
assert.deepEqual(encoded, { path: "L/8=", label: "fixture" })
const decoded = Result.getOrThrow(Schema.decodeResult(codec)(encoded))
assert.deepEqual(BytePath.toBytes(decoded.path), Uint8Array.of(47, 255))
assert.equal(decoded.label, "fixture")
`
  )
  execFileSync(process.execPath, [
    fileURLToPath(import.meta.resolve("typescript-js/bin/tsc")),
    "--strict",
    "--module",
    "NodeNext",
    "--target",
    "ES2024",
    "--skipLibCheck",
    "--noEmitOnError",
    consumer
  ], { stdio: "inherit" })
  await import(pathToFileURL(join(temporary, "consumer.mjs")).href)
} finally {
  await rm(temporary, { recursive: true, force: true })
}
