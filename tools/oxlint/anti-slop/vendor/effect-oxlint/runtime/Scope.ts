import type { Scope as OxlintScope, Variable } from "@oxlint/plugins"
import { dual, pipe } from "effect/Function"
import * as Option from "effect/Option"

/**
 * Find a variable by name, walking up the scope chain.
 *
 * Starts at the given scope and checks each `upper` scope until found
 * or the global scope is exhausted.
 *
 * @since 0.2.0
 */
export const findVariableUp: {
  (name: string): (scope: OxlintScope) => Option.Option<Variable>
  (scope: OxlintScope, name: string): Option.Option<Variable>
} = dual(2, (scope: OxlintScope, name: string): Option.Option<Variable> => {
  const walk = (current: OxlintScope): Option.Option<Variable> =>
    pipe(
      Option.fromNullishOr(current.set.get(name)),
      Option.orElse(() =>
        pipe(
          Option.fromNullishOr(current.upper),
          Option.flatMap((parent) => walk(parent))
        )
      )
    )
  return walk(scope)
})
