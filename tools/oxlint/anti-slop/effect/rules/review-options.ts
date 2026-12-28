import { defineRule, type ESTree, type SourceCode } from "@oxlint/plugins"
import { concurrencyRule } from "../shared/concurrency.ts"
import {
  collectEffectModuleNames,
  type EffectModuleNames,
  keyName,
  moduleCallName,
  resolveIdentifier,
  unwrapExpression
} from "../shared/effect-modules.ts"
import { memberWritten, resolveConst, wrapped } from "../shared/static-values.ts"

// Dynamic keys and spreads can change which policy actually runs.
function staticOptions(call: ESTree.CallExpression, source: SourceCode): ESTree.ObjectExpression | undefined {
  const last = call.arguments.at(-1)
  if (!last || last.type === "SpreadElement") return
  const options = resolveConst(source, last)
  if (options.type !== "ObjectExpression" || options.properties.some((p) => p.type !== "Property" || p.computed)) return
  const owner = wrapped(options).parent
  if (
    owner?.type === "VariableDeclarator" && owner.id.type === "Identifier" &&
    memberWritten(source, owner.id, call.range[0])
  ) return
  return options
}

function importedCall(
  call: ESTree.CallExpression,
  source: SourceCode,
  names: EffectModuleNames,
  module: "Effect" | "Schedule"
) {
  const method = moduleCallName(call, names, module)
  if (!method) return
  const callee = unwrapExpression(call.callee)
  if (callee.type !== "MemberExpression" || callee.object.type !== "Identifier") return
  const binding = resolveIdentifier(source, callee.object)
  if (binding?.defs[0]?.type !== "ImportBinding") return
  return method
}

function option(source: SourceCode, options: ESTree.ObjectExpression, name: string) {
  const property = options.properties.findLast((p) => p.type === "Property" && keyName(p.key) === name)
  if (property?.type !== "Property") return
  const value = resolveConst(source, property.value)
  if (value.type === "UnaryExpression" && value.operator === "void") return
  if (value.type === "Identifier" && value.name === "undefined" && !resolveIdentifier(source, value)?.defs.length) {
    return
  }
  return value
}

// An arbitrary schedule can select failures itself. A standard delay only
// spaces out the attempts, so still inspect the error filter in that case.
function delayOnly(schedule: ESTree.Expression, source: SourceCode, names: EffectModuleNames) {
  const value = resolveConst(source, schedule)
  if (value.type !== "CallExpression") return false
  const name = importedCall(value, source, names, "Schedule")
  return name === "spaced" || name === "exponential" || name === "fixed" || name === "fibonacci"
}

function positiveCount(expression: ESTree.Argument | undefined, source: SourceCode) {
  if (!expression || expression.type === "SpreadElement") return false
  const count = resolveConst(source, expression)
  return count.type === "Literal" && typeof count.value === "number" && count.value > 0
}

function recurs(schedule: ESTree.Argument | undefined, source: SourceCode, names: EffectModuleNames) {
  if (!schedule || schedule.type === "SpreadElement") return false
  const value = resolveConst(source, schedule)
  return value.type === "CallExpression" && importedCall(value, source, names, "Schedule") === "recurs" &&
    positiveCount(value.arguments[0], source)
}

function filtersFailures(predicate: ESTree.Expression | undefined, continueOn: boolean) {
  if (!predicate) return false
  if (predicate.type !== "ArrowFunctionExpression" || predicate.body.type === "BlockStatement") return true
  const body = unwrapExpression(predicate.body)
  return body.type !== "Literal" || body.value !== continueOn
}

export const reviewRetryFilter = defineRule({
  meta: {
    type: "suggestion",
    messages: {
      check:
        "This attempt limit retries every error. Check that the error channel contains only transient failures or supply a while or until predicate."
    }
  },
  create(context) {
    const names = collectEffectModuleNames(context.sourceCode)
    return {
      CallExpression(call) {
        if (importedCall(call, context.sourceCode, names, "Effect") !== "retry") return
        const source = context.sourceCode
        const options = staticOptions(call, source)
        if (
          options && (filtersFailures(option(source, options, "while"), true) ||
            filtersFailures(option(source, options, "until"), false))
        ) return
        const schedule = options ? option(source, options, "schedule") : call.arguments.at(-1)
        const times = options && option(source, options, "times")
        if (times && !positiveCount(times, source)) return
        if (!recurs(schedule, source, names)) {
          if (!times || (schedule && (schedule.type === "SpreadElement" || !delayOnly(schedule, source, names)))) return
        }
        context.report({ node: call, messageId: "check" })
      }
    }
  }
})

export const noInputSizedConcurrency = concurrencyRule("input")
