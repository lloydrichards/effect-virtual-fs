import * as Schema from "effect/Schema"

const declaredPackages = Schema.optionalKey(Schema.Record(Schema.String, Schema.String))

export const Lock = Schema.Struct({
  workspaces: Schema.Record(
    Schema.String,
    Schema.Struct({
      name: Schema.optionalKey(Schema.String),
      dependencies: declaredPackages,
      devDependencies: declaredPackages,
      optionalDependencies: declaredPackages,
      peerDependencies: declaredPackages
    })
  ),
  packages: Schema.Record(Schema.String, Schema.TupleWithRest(Schema.Tuple([Schema.String]), [Schema.Unknown]))
})

export const hasLatest = Schema.is(Schema.Struct({ latest: Schema.String }))

const position = { path: Schema.String, name: Schema.String, line: Schema.Int, cognitive: Schema.Int }

export const Fallow = Schema.Struct({
  findings: Schema.Array(Schema.Struct({
    details: Schema.Struct({ ...position, col: Schema.Int, line_count: Schema.Int })
  }))
})

export const Scan = Schema.Struct({
  checked: Schema.Int,
  unavailable: Schema.Array(Schema.Struct({ name: Schema.String, reason: Schema.String })),
  updates: Schema.Array(Schema.Struct({
    name: Schema.String,
    current: Schema.String,
    latest: Schema.String,
    owners: Schema.optionalKey(Schema.Array(Schema.String))
  })),
  findings: Schema.NullOr(Schema.Array(Schema.Struct({ ...position, lines: Schema.Int })))
})

export const isLock = Schema.is(Lock)

export const isFallow = Schema.is(Fallow)

export const isScan = Schema.is(Scan)
