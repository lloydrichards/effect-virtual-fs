/** Construct acquireRelease resources inside the acquire Effect, not before it. */
import type { ESTree } from "@oxlint/plugins"
import * as Arr from "effect/Array"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as Predicate from "effect/Predicate"

import { effectMethod } from "../../../effect/shared/effect-method.ts"
import { unwrapExpression } from "../../../effect/shared/effect-modules.ts"
import { selection, staticField } from "../../../effect/shared/static-fields.ts"
import { resolveConst } from "../../../effect/shared/static-values.ts"
import { Diagnostic, Rule, RuleContext, Scope } from "../runtime/index.ts"
import { ancestors } from "./_ast-ancestors.ts"
import { expressionArgument } from "./_call-arguments.ts"

type Thunk = ESTree.ArrowFunctionExpression | ESTree.Function

const isWithin = (node: ESTree.Node, ancestor: ESTree.Node): boolean => {
  if (node === ancestor) return true
  for (const current of ancestors(node)) {
    if (current === ancestor) return true
  }
  return false
}

const isThunk = (node: ESTree.Expression): node is Thunk =>
  node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression"

/** The value a thunk returns, when its body is an expression or holds exactly one return. */
const singleReturnedValue = (thunk: Thunk): Option.Option<ESTree.Expression> => {
  const body = thunk.body
  if (Predicate.isNull(body)) return Option.none()
  if (body.type !== "BlockStatement") return Option.some(body)
  const last = body.body.at(-1)
  if (last?.type !== "ReturnStatement") return Option.none()
  // Other statements may assign an outer handle during acquisition.
  if (
    !body.body.slice(0, -1).every((statement) => statement.type === "VariableDeclaration" && statement.kind === "const")
  ) {
    return Option.none()
  }
  return Option.fromNullOr(last.argument)
}

export const noEagerAcquire = Rule.define({
  name: "no-eager-acquire",
  meta: Rule.meta({
    type: "problem",
    description: "Construct a resource inside the Effect.acquireRelease acquire Effect, not before it."
  }),
  create: function*() {
    const ctx = yield* RuleContext
    const method = (call: ESTree.CallExpression) =>
      effectMethod(ctx.sourceCode, resolveConst(ctx.sourceCode, call.callee))

    /** Whether the value was bound outside the thunk, so it exists before acquire runs. */
    const isCaptured = (
      expression: ESTree.Expression,
      thunk: Thunk,
      seen: Set<ESTree.Node>
    ): boolean => {
      const value = unwrapExpression(expression)
      if (value.type === "ThisExpression") return true
      // Both property reads and destructuring can invoke a lazy getter. A binding
      // destructured outside the thunk already holds the result of that read.
      const read = selection(ctx.sourceCode, value)
      if (read) {
        if (value.type === "Identifier" && !isWithin(read.object, thunk)) return true
        if (read.key === null || read.object.type === "Super") return false
        const field = staticField(ctx.sourceCode, read.object, read.key, Infinity)
        if (!field || field.parent?.type !== "Property" || field.parent.kind !== "init") return false
        return !isWithin(field, thunk)
      }
      if (value.type !== "Identifier") return false
      return Option.match(Scope.findVariableUp(ctx.sourceCode.getScope(value), value.name), {
        onNone: () => true,
        onSome: (variable) =>
          Option.match(Arr.head(variable.defs), {
            onNone: () => true,
            onSome: (definition) => isCapturedDefinition(definition.node, value.name, thunk, seen)
          })
      })
    }

    /** Whether a binding's definition holds a value that exists before the thunk runs. */
    const isCapturedDefinition = (
      definition: ESTree.Node,
      name: string,
      thunk: Thunk,
      seen: Set<ESTree.Node>
    ): boolean => {
      if (seen.has(definition)) return false
      seen.add(definition)
      if (!isWithin(definition, thunk)) return true
      if (definition.type === "VariableDeclarator") {
        const init = definition.init
        return Predicate.isNotNull(init) && isCaptured(init, thunk, seen)
      }
      return Option.exists(
        Arr.findFirst(
          thunk.params,
          (parameter): parameter is ESTree.AssignmentPattern =>
            parameter.type === "AssignmentPattern" &&
            parameter.left.type === "Identifier" &&
            parameter.left.name === name
        ),
        (defaulted) => isCaptured(defaulted.right, thunk, seen)
      )
    }

    const returnsCapturedHandle = (expression: ESTree.CallExpression): boolean => {
      if (method(expression) !== "sync") return false
      const thunk = Option.filter(
        Option.map(expressionArgument(expression, 0), unwrapExpression),
        isThunk
      )
      return Option.exists(
        thunk,
        (lazy) => Option.exists(singleReturnedValue(lazy), (returned) => isCaptured(returned, lazy, new Set()))
      )
    }

    return {
      CallExpression: (node: ESTree.CallExpression) => {
        if (method(node) !== "acquireRelease") return Effect.void
        const eagerAcquire = Option.filter(expressionArgument(node, 0), (acquire) => {
          const expression = resolveConst(ctx.sourceCode, acquire)
          return expression.type === "CallExpression" &&
            (method(expression) === "succeed" || returnsCapturedHandle(expression))
        })
        return Option.match(eagerAcquire, {
          onNone: () => Effect.void,
          onSome: (acquire) =>
            ctx.report(
              Diagnostic.make({
                node: acquire,
                message:
                  "Acquire the resource lazily inside Effect.acquireRelease so interruption cannot occur between allocation and finalizer registration."
              })
            )
        })
      }
    }
  }
})
