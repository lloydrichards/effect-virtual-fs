import { defineRule, type ESTree, type SourceCode } from "@oxlint/plugins"
import { effectMethod, isEffectModule } from "../shared/effect-method.ts"
import { resolveIdentifier, unwrapExpression } from "../shared/effect-modules.ts"
import { unlimited } from "../shared/limits.ts"
import { staticField } from "../shared/static-fields.ts"
import { resolveConst } from "../shared/static-values.ts"

function arrayType(type: ESTree.TSType | undefined): boolean {
  if (!type) return false
  if (type.type === "TSArrayType" || type.type === "TSTupleType") return true
  if (type.type === "TSTypeOperator" && type.operator === "readonly") return arrayType(type.typeAnnotation)
  return type.type === "TSTypeReference" && type.typeName.type === "Identifier" &&
    (type.typeName.name === "Array" || type.typeName.name === "ReadonlyArray")
}

function binding(source: SourceCode, expression: ESTree.Expression) {
  const value = unwrapExpression(expression)
  if (value.type !== "Identifier") return
  const name = resolveIdentifier(source, value)?.defs[0]?.name
  return name?.type === "Identifier" ? name : undefined
}

function argumentList(source: SourceCode, expression: ESTree.Expression) {
  const value = resolveConst(source, expression)
  if (value.type === "ArrayExpression") return true
  // A computed initializer can lose the declaration's array annotation.
  const name = binding(source, expression)
  if (arrayType(name?.typeAnnotation?.typeAnnotation)) return true
  const target = binding(source, value)
  return target !== undefined &&
    (target.parent?.type === "RestElement" || arrayType(target.typeAnnotation?.typeAnnotation) ||
      (target.parent?.type === "AssignmentPattern" &&
        resolveConst(source, target.parent.right).type === "ArrayExpression"))
}

function templateFactory(source: SourceCode, first: ESTree.Expression) {
  if (resolveConst(source, first).type === "ObjectExpression") return true
  const type = binding(source, first)?.typeAnnotation?.typeAnnotation
  if (type?.type !== "TSTypeReference") return false
  const name = type.typeName
  if (name.type === "Identifier") return effectMethod(source, name, "process/ChildProcess") === "CommandOptions"
  return name.type === "TSQualifiedName" && name.left.type === "Identifier" && name.right.name === "CommandOptions" &&
    isEffectModule(source, name.left, "process/ChildProcess")
}

const durationUnits = new Set(["millis", "seconds", "minutes", "hours", "days", "weeks"])

function infiniteDuration(source: SourceCode, value: ESTree.Expression) {
  if (value.type !== "CallExpression") return effectMethod(source, value, "Duration") === "infinity"
  const unit = effectMethod(source, resolveConst(source, value.callee), "Duration")
  const [amount] = value.arguments
  return durationUnits.has(unit ?? "") && amount && amount.type !== "SpreadElement" &&
    unlimited(source, resolveConst(source, amount), false)
}

function absent(source: SourceCode, expression: ESTree.Expression) {
  const value = resolveConst(source, expression)
  if (value.type === "UnaryExpression" && value.operator === "void") return true
  return value.type === "Identifier" && value.name === "undefined" && !resolveIdentifier(source, value)?.defs.length
}

function needsEscalation(source: SourceCode, options: ESTree.Expression, before: number) {
  if (absent(source, options)) return true
  const delay = staticField(source, options, "forceKillAfter", before)
  if (delay === undefined) return false
  if (delay !== null) {
    const value = resolveConst(source, delay)
    const infinite = unlimited(source, value, true) ||
      (value.type === "Literal" && value.value === "Infinity") ||
      (value.type === "TemplateLiteral" && !value.expressions.length && value.quasis[0]?.value.cooked === "Infinity") ||
      infiniteDuration(source, value)
    if (!infinite) return false
  }

  const signal = staticField(source, options, "killSignal", before)
  if (signal === undefined) return false
  const value = signal && resolveConst(source, signal)
  return value?.type !== "Literal" || (value.value !== "SIGKILL" && value.value !== 9)
}

export const requireForceKillAfter = defineRule({
  meta: {
    type: "problem",
    messages: {
      missing: "Set a finite forceKillAfter so cancellation escalates if the child ignores its termination signal."
    }
  },
  create(context) {
    const source = context.sourceCode
    const make = (target: ESTree.Expression) =>
      effectMethod(source, resolveConst(source, target), "process/ChildProcess") === "make"

    return {
      TaggedTemplateExpression(node) {
        if (make(node.tag)) context.report({ node, messageId: "missing" })
      },
      CallExpression(node) {
        if (!make(node.callee) || node.arguments.some((arg) => arg.type === "SpreadElement")) return
        const [first, second, third] = node.arguments
        if (!first || first.type === "SpreadElement") return
        const tag = node.parent?.type === "TaggedTemplateExpression" && node.parent.tag === node
        const templateOptions = tag || (!second && templateFactory(source, first))
        const options = templateOptions ? first : third ?? second
        if (options?.type === "SpreadElement") return
        if (
          !options || (!third && !templateOptions && argumentList(source, options)) ||
          needsEscalation(source, options, node.range[0])
        ) {
          context.report({ node, messageId: "missing" })
        }
      }
    }
  }
})
