// Check the shape in place so refresh retains upstream metadata and key order.
import * as Schema from "effect/Schema"

const revision = { commit: Schema.String, base: Schema.String }

const provenance = {
  ...revision,
  repository: Schema.String,
  pullRequest: Schema.String,
  compatibility: Schema.optionalKey(Schema.Struct(revision))
}

const isSnapshot = Schema.is(Schema.Struct({
  ...provenance,
  files: Schema.NonEmptyArray(Schema.Struct({ filename: Schema.String, patch: Schema.mutableKey(Schema.String) }))
}))

const isManifest = Schema.is(Schema.Struct({
  ...provenance,
  files: Schema.Record(Schema.String, Schema.String)
}))

/** @param {string} source */
export function parseSnapshot(source) {
  /** @type {unknown} */
  const snapshot = JSON.parse(source)

  if (!isSnapshot(snapshot)) throw new Error("Invalid upstream snapshot")

  return snapshot
}

/** @param {string} source */
export function parseManifest(source) {
  /** @type {unknown} */
  const manifest = JSON.parse(source)

  if (!isManifest(manifest)) throw new Error("Invalid upstream manifest")

  return manifest
}
