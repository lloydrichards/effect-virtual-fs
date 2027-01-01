import { defineRule, type ESTree } from "@oxlint/plugins"
import { unwrapExpression } from "../effect/shared/effect-modules.ts"
import { wrapped } from "../effect/shared/static-values.ts"

function depth(node: ESTree.Expression): number {
  const value = unwrapExpression(node)
  if (value.type !== "ConditionalExpression") return 0
  return 1 + Math.max(depth(value.test), depth(value.consequent), depth(value.alternate))
}

export const maxTernaryDepthRule = defineRule({
  meta: {
    type: "suggestion",
    messages: {
      exceeded:
        "This conditional chain is {{depth}} levels deep. Split decisions deeper than two levels into named steps or guard clauses."
    }
  },
  create(context) {
    return {
      ConditionalExpression(node) {
        if (wrapped(node).parent?.type === "ConditionalExpression") return
        const levels = depth(node)
        if (levels > 2) context.report({ node, messageId: "exceeded", data: { depth: levels } })
      }
    }
  }
})
