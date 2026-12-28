/** Run Effect visitors at the synchronous Oxlint boundary. */
import type { ESTree, Visitor as OxlintVisitor } from "@oxlint/plugins"
import type * as Effect from "effect/Effect"
import * as R from "effect/Record"
import type { RuleContext } from "./RuleContext.ts"

export type EffectHandler<N = ESTree.Node> = {
  bivarianceHack(node: N): Effect.Effect<void, never, RuleContext>
}["bivarianceHack"]

/**
 * A map from AST node type names (and `"NodeType:exit"` variants) to
 * effectful handlers.
 *
 * This is the internal representation — handlers accept `ESTree.Node`.
 *
 * @since 0.1.0
 */
export type EffectVisitor = {
  readonly [key: string]: EffectHandler
}

export const toOxlintVisitor = (
  effectVisitor: EffectVisitor,
  runHandler: (effect: Effect.Effect<void, never, RuleContext>) => void
): OxlintVisitor => R.map(effectVisitor, (handler) => (node: ESTree.Node) => runHandler(handler(node)))
