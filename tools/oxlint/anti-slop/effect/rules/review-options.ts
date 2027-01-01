import { defineRule, type ESTree, type SourceCode } from "@oxlint/plugins"
import { concurrencyRule } from "../shared/concurrency.ts"
import { effectMethod } from "../shared/effect-method.ts"
import { type FunctionNode, keyName, resolveIdentifier, unwrapExpression } from "../shared/effect-modules.ts"
import { localFunction } from "../shared/failures.ts"
import { selection, staticField } from "../shared/static-fields.ts"
import { memberWritten, resolveConst, wrapped } from "../shared/static-values.ts"

// Only infer a missing predicate when the entire options object is known.
function staticOptions(call: ESTree.CallExpression, source: SourceCode): ESTree.ObjectExpression | undefined {
  const last = call.arguments.at(-1)
  if (!last || last.type === "SpreadElement") return
  const options = resolveConst(source, last)
  if (
    options.type !== "ObjectExpression" ||
    options.properties.some((p) => p.type !== "Property" || p.computed || p.kind !== "init")
  ) return
  // Effect reads the predicates on failure, so even writes after retry() matter.
  const owner = wrapped(options).parent
  if (
    owner?.type === "VariableDeclarator" && owner.id.type === "Identifier" &&
    memberWritten(source, owner.id, Infinity)
  ) return
  return options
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
function delayOnly(schedule: ESTree.Expression, source: SourceCode) {
  const value = resolveConst(source, schedule)
  if (value.type !== "CallExpression") return false
  const name = effectMethod(source, resolveConst(source, value.callee), "Schedule")
  return name === "spaced" || name === "exponential" || name === "fixed" || name === "fibonacci"
}

function positiveCount(expression: ESTree.Argument | undefined, source: SourceCode) {
  if (!expression || expression.type === "SpreadElement") return false
  const count = resolveConst(source, expression)
  return count.type === "Literal" && typeof count.value === "number" && count.value > 0
}

function recurs(schedule: ESTree.Argument | undefined, source: SourceCode) {
  if (!schedule || schedule.type === "SpreadElement") return false
  const value = resolveConst(source, schedule)
  return value.type === "CallExpression" &&
    effectMethod(source, resolveConst(source, value.callee), "Schedule") === "recurs" &&
    positiveCount(value.arguments[0], source)
}

function singleReturn({ body }: FunctionNode) {
  if (body?.type !== "BlockStatement") return body
  const [only] = body.body
  return body.body.length === 1 && only?.type === "ReturnStatement" ? only.argument : undefined
}

// A retry factory may run after a later assignment. Follow only stable data fields.
function dataField(source: SourceCode, object: ESTree.Expression, key: string) {
  const field = staticField(source, object, key, Infinity)
  if (!field || (field.parent?.type === "Property" && field.parent.kind !== "init")) return
  return resolveConst(source, field)
}

function alwaysContinues(source: SourceCode, options: ESTree.Expression, name: "while" | "until") {
  const continueOn = name === "while"
  const constant = continueOn ? "constTrue" : "constFalse"
  let predicate = dataField(source, options, name)
  const seen = new Set<ESTree.Expression>()
  while (predicate) {
    if (effectMethod(source, predicate, "Function") === constant) return true
    const field = selection(source, predicate)
    if (!field) break
    if (!field.key || seen.has(predicate)) return false
    seen.add(predicate)
    predicate = dataField(source, field.object, field.key)
  }
  const fn = localFunction(source, predicate)
  if (!fn || fn.async || fn.generator) return false
  const result = singleReturn(fn)
  if (!result) return false
  const body = unwrapExpression(result)
  return body.type === "Literal" && body.value === continueOn
}

function retryFilter(mode: "constant" | "missing") {
  return defineRule({
    meta: {
      type: "suggestion",
      messages: {
        check: mode === "constant"
          ? "This retry predicate always continues. Remove it or select the failures to retry."
          : "This attempt limit retries every error. Check that the error channel contains only transient failures or supply a while or until predicate."
      }
    },
    create(context) {
      const source = context.sourceCode
      return {
        CallExpression(call) {
          if (effectMethod(source, resolveConst(source, call.callee)) !== "retry") return
          if (mode === "constant") {
            const arg = call.arguments.at(-1)
            if (!arg || arg.type === "SpreadElement") return
            if (alwaysContinues(source, arg, "while") || alwaysContinues(source, arg, "until")) {
              context.report({ node: call, messageId: "check" })
            }
            return
          }
          const options = staticOptions(call, source)
          if (options && (option(source, options, "while") || option(source, options, "until"))) return
          const schedule = options ? option(source, options, "schedule") : call.arguments.at(-1)
          const times = options && option(source, options, "times")
          if (times && !positiveCount(times, source)) return
          if (!recurs(schedule, source)) {
            if (!times || (schedule && (schedule.type === "SpreadElement" || !delayOnly(schedule, source)))) return
          }
          context.report({ node: call, messageId: "check" })
        }
      }
    }
  })
}

export const noConstantRetryFilter = retryFilter("constant")
export const reviewRetryFilter = retryFilter("missing")
export const noInputSizedConcurrency = concurrencyRule("input")
