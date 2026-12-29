/** Do not collect a clearly unbounded Stream without a terminating operation. */
import type { ESTree } from "@oxlint/plugins"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"

import { scheduleBound } from "../../../effect/rules/no-unbounded-retry.ts"
import { collectEffectModuleNames, type EffectModuleNames } from "../../../effect/shared/effect-modules.ts"
import { unlimited } from "../../../effect/shared/limits.ts"
import { resolveConst } from "../../../effect/shared/static-values.ts"
import { Diagnostic, Rule, RuleContext } from "../runtime/index.ts"
import { expressionArgument } from "./_call-arguments.ts"
import { importedNamespaces, isStaticMember, visibleNamespaces } from "./_effect-namespaces.ts"

const unboundedSources = new Set(["fromPubSub", "fromPubSubTake", "fromQueue", "forever", "tick"])
const collectOperations = new Set(["runCollect"])
// Stream timeouts restart after each emission, so a busy stream can run forever.
const terminatingOperations = new Set([
  "takeUntil",
  "takeUntilEffect",
  "takeWhile",
  "takeWhileEffect"
])

const staticOperation = (
  node: ESTree.Argument,
  streamNamespaces: ReadonlySet<string>,
  operations: ReadonlySet<string>
): boolean => {
  if (node.type === "SpreadElement") return false
  let candidate: ESTree.Expression = node
  if (node.type === "CallExpression" && node.callee.type !== "Super") candidate = node.callee
  for (const operation of operations) {
    if (isStaticMember(candidate, streamNamespaces, operation)) return true
  }
  return false
}

const isPipeMember = (node: ESTree.Expression): node is ESTree.MemberExpression =>
  node.type === "MemberExpression" &&
  !node.computed &&
  node.property.type === "Identifier" &&
  node.property.name === "pipe"

const unboundedRoot = (
  node: ESTree.Expression,
  streamNamespaces: ReadonlySet<string>,
  names: EffectModuleNames
): Option.Option<ESTree.Node> => {
  if (node.type !== "CallExpression" || node.callee.type === "Super") return Option.none()
  for (const source of unboundedSources) {
    if (isStaticMember(node.callee, streamNamespaces, source)) return Option.some(node)
  }

  const takesInfinity = (operation: ESTree.CallExpression, index: number) =>
    Option.exists(
      expressionArgument(operation, index),
      (count) => unlimited(names.source, resolveConst(names.source, count), false)
    )

  if (
    node.arguments.length === 2 &&
    (isStaticMember(node.callee, streamNamespaces, "timeout") ||
      (isStaticMember(node.callee, streamNamespaces, "take") && takesInfinity(node, 1)) ||
      isStaticMember(node.callee, streamNamespaces, "timeoutOrElse"))
  ) {
    return Option.flatMap(expressionArgument(node, 0), (source) => unboundedRoot(source, streamNamespaces, names))
  }

  const repeatsForever = (operation: ESTree.CallExpression, index: number) =>
    Option.exists(
      expressionArgument(operation, index),
      (schedule) => scheduleBound({ sourceCode: names.source, names }, schedule) === "unbounded"
    )

  const repeat: boolean = isStaticMember(node.callee, streamNamespaces, "repeat")
  if (repeat) {
    if (repeatsForever(node, 1)) return Option.some(node)
    // A finite repeat still needs its source to finish.
    return Option.flatMap(expressionArgument(node, 0), (source) => unboundedRoot(source, streamNamespaces, names))
  }

  if (!isPipeMember(node.callee)) return Option.none()
  let root = unboundedRoot(node.callee.object, streamNamespaces, names)

  for (const step of node.arguments) {
    if (staticOperation(step, streamNamespaces, collectOperations)) break
    if (staticOperation(step, streamNamespaces, terminatingOperations)) root = Option.none()
    if (step.type === "SpreadElement") continue
    if (
      step.type === "CallExpression" && step.callee.type !== "Super" &&
      isStaticMember(step.callee, streamNamespaces, "take") && !takesInfinity(step, 0)
    ) root = Option.none()
    if (isStaticMember(step, streamNamespaces, "forever")) root = Option.some(step)
    if (
      step.type === "CallExpression" && step.callee.type !== "Super" &&
      isStaticMember(step.callee, streamNamespaces, "repeat") && repeatsForever(step, 0)
    ) root = Option.some(step)
  }
  return root
}

const collectedSource = (
  node: ESTree.CallExpression,
  streamNamespaces: ReadonlySet<string>
): Option.Option<ESTree.Expression> => {
  if (node.callee.type === "Super") return Option.none()
  const dataFirstRunCollect: boolean = isStaticMember(node.callee, streamNamespaces, "runCollect")
  if (dataFirstRunCollect) return expressionArgument(node, 0)
  if (!isPipeMember(node.callee)) {
    return Option.none()
  }
  const collects = node.arguments.some((operation) => staticOperation(operation, streamNamespaces, collectOperations))
  if (!collects) return Option.none()
  return Option.some(node)
}

export const noRunCollectOnUnboundedStream = Rule.define({
  name: "no-run-collect-on-unbounded-stream",
  meta: Rule.meta({
    type: "problem",
    description: "Do not collect a clearly unbounded Stream without a terminating operation."
  }),
  create: function*() {
    const ctx = yield* RuleContext
    const streamNamespaces = new Set(["Stream"])
    const names = collectEffectModuleNames(ctx.sourceCode)

    return {
      ImportDeclaration: (node) => {
        if (node.type !== "ImportDeclaration") return Effect.void
        for (const name of importedNamespaces(node, "Stream", "effect/Stream")) {
          streamNamespaces.add(name)
        }
        return Effect.void
      },
      CallExpression: (node) => {
        if (node.type !== "CallExpression") return Effect.void
        const namespaces = visibleNamespaces(ctx, node, streamNamespaces)
        const root = Option.flatMap(
          collectedSource(node, namespaces),
          (source) => unboundedRoot(source, namespaces, names)
        )
        return Option.match(root, {
          onNone: () => Effect.void,
          onSome: (stream) =>
            ctx.report(
              Diagnostic.make({
                node: stream,
                message:
                  "Do not collect a clearly unbounded Stream. Add a terminating operation or consume it with runForEach or runDrain."
              })
            )
        })
      }
    }
  }
})
