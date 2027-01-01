import { defineRule, type ESTree, type SourceCode } from "@oxlint/plugins"
import { effectMethod, isEffectModule, isEffectPipe, memberName } from "../shared/effect-method.ts"
import { isFunction, pipeReceiver, resolveIdentifier, returnedExpressions, walk } from "../shared/effect-modules.ts"
import { selection } from "../shared/static-fields.ts"
import { resolveConst } from "../shared/static-values.ts"

const http = new Set([
  "execute",
  "get",
  "query",
  "head",
  "post",
  "put",
  "patch",
  "del",
  "options"
])

type Client = "sql/SqlClient" | "http/HttpClient"

function service(source: SourceCode, tag: ESTree.Expression, kind: Client) {
  return effectMethod(source, tag, kind) === kind.split("/")[1]
}

function configuredTransform(source: SourceCode, call: ESTree.CallExpression) {
  const method = effectMethod(source, resolveConst(source, call.callee), "http/HttpClient")
  return method === "filterStatus" || method === "timeout"
}

function httpTransform(source: SourceCode, step: ESTree.Argument) {
  if (step.type === "SpreadElement") return false
  const value = resolveConst(source, step)
  if (value.type === "CallExpression") {
    return value.arguments.length === 1 && configuredTransform(source, value)
  }
  const method = effectMethod(source, value, "http/HttpClient")
  return method === "withScope" || method === "filterStatusOk"
}

// A SQL client without transforms still uses its original transaction service.
function clientOwner(
  source: SourceCode,
  receiver: ESTree.Expression,
  kind: Client,
  seen = new Set<ESTree.Node>()
): ESTree.Node | undefined {
  const value = resolveConst(source, receiver)
  if (seen.has(value)) return
  seen.add(value)
  if (value.type === "YieldExpression" && value.delegate && value.argument) {
    const lookup = resolveConst(source, value.argument)
    if (service(source, lookup, kind)) return value
    if (lookup.type !== "CallExpression" || effectMethod(source, resolveConst(source, lookup.callee)) !== "service") {
      return
    }
    const [tag] = lookup.arguments
    return tag && tag.type !== "SpreadElement" && service(source, resolveConst(source, tag), kind) ? value : undefined
  }
  if (
    value.type === "CallExpression" && kind === "sql/SqlClient" && value.callee.type === "MemberExpression" &&
    memberName(value.callee) === "withoutTransforms"
  ) {
    return clientOwner(source, value.callee.object, kind, seen)
  }
  if (value.type === "CallExpression" && kind === "http/HttpClient") {
    const direct = httpTransform(source, value.callee) ||
      (value.arguments.length === 2 && configuredTransform(source, value))
    const [input, ...transforms] = direct ? value.arguments : pipeline(source, value)
    if (!input || input.type === "SpreadElement") return
    if (!direct && !transforms.every((step) => httpTransform(source, step))) return
    return clientOwner(source, input, kind, seen)
  }
  if (value.type !== "Identifier") return
  const def = resolveIdentifier(source, value)?.defs[0]
  if (def?.type !== "Parameter" || def.name.type !== "Identifier") return
  const annotation = def.name.typeAnnotation?.typeAnnotation
  if (annotation?.type === "TSTypeReference") {
    const type = annotation.typeName
    if (
      type.type === "TSQualifiedName" &&
      type.left.type === "Identifier" &&
      type.right.name === kind.split("/")[1] &&
      isEffectModule(source, type.left, kind)
    ) {
      return def.name
    }
    if (type.type === "Identifier" && service(source, type, kind)) return def.name
  }
  const parent = def.node.parent
  if (
    parent?.type !== "CallExpression" ||
    parent.callee.type !== "MemberExpression"
  ) {
    return
  }
  if (
    memberName(parent.callee) === "use" &&
    service(source, parent.callee.object, kind)
  ) return def.name
}

function sqlStep(source: SourceCode, step: ESTree.Expression, method: string) {
  const field = selection(source, resolveConst(source, step))
  if (field?.key !== method) return
  return clientOwner(source, field.object, "sql/SqlClient")
}

function network(source: SourceCode, method: ESTree.Expression) {
  if (http.has(effectMethod(source, method, "http/HttpClient") ?? "")) {
    return true
  }
  const field = selection(source, method)
  return field !== undefined && http.has(field.key ?? "") &&
    clientOwner(source, field.object, "http/HttpClient") !== undefined
}

function pipeline(source: SourceCode, call: ESTree.CallExpression) {
  const receiver = pipeReceiver(call)
  if (receiver) return [receiver, ...call.arguments]
  const fn = resolveConst(source, call.callee)
  if (
    isEffectPipe(source, fn) ||
    effectMethod(source, fn) === "fnUntraced" ||
    effectMethod(source, fn) === "fn" ||
    (fn.type === "CallExpression" && effectMethod(source, fn.callee) === "fn")
  ) {
    return call.arguments
  }
  return []
}

// Only this client's afterCommit is known to defer the preceding steps.
function duringTransaction(
  source: SourceCode,
  steps: readonly ESTree.Argument[],
  owner: ESTree.Node
) {
  const deferred = steps.findLastIndex(
    (step) =>
      step.type !== "SpreadElement" &&
      sqlStep(source, step, "afterCommit") === owner
  )
  return steps.slice(deferred + 1)
}

// Inspect executed Effects only. Building a request in a generator and returning
// it as a value is different from yielding it. afterCommit runs outside the write.
function requests(
  source: SourceCode,
  roots: readonly ESTree.Argument[],
  owner: ESTree.Node
) {
  const seen = new Set<ESTree.Node>()
  const found: ESTree.Node[] = []
  // A successful Effect can hold a request as data. A following flatten executes it.
  function visitFlattened(arg: ESTree.Argument) {
    if (arg.type === "SpreadElement") return
    const inner = resolveConst(source, arg)
    if (inner.type === "CallExpression" && effectMethod(source, resolveConst(source, inner.callee)) === "succeed") {
      inner.arguments.forEach(visit)
    } else visit(arg)
  }
  function visitSteps(steps: readonly ESTree.Argument[]) {
    steps.forEach((step, index) => {
      const next = steps[index + 1]
      if (next && next.type !== "SpreadElement" && effectMethod(source, resolveConst(source, next)) === "flatten") {
        visitFlattened(step)
      } else visit(step)
    })
  }
  const visit = (arg: ESTree.Argument): void => {
    if (arg.type === "SpreadElement") return
    const value = resolveConst(source, arg)
    if (seen.has(value)) return
    seen.add(value)
    if (isFunction(value)) {
      if (!value.generator) returnedExpressions(value).forEach(visit)
      else if (value.body) {
        walk(value.body, (node) => {
          if (isFunction(node)) return false
          if (node.type === "YieldExpression" && node.argument) {
            visit(node.argument)
          }
          return true
        })
      }
      return
    }
    if (value.type === "ConditionalExpression") {
      visit(value.consequent)
      visit(value.alternate)
      return
    }
    if (value.type === "ArrayExpression") {
      for (const item of value.elements) if (item) visit(item)
      return
    }
    if (value.type !== "CallExpression") {
      if (network(source, value)) found.push(value)
      return
    }
    const fn = resolveConst(source, value.callee)
    if (network(source, fn)) {
      found.push(value)
      return
    }
    if (sqlStep(source, fn, "afterCommit") === owner) return
    const steps = pipeline(source, value)
    if (steps.length) {
      visitSteps(duringTransaction(source, steps, owner))
      return
    }
    const method = effectMethod(source, fn)
    if (method === "succeed" || method === "sync") return
    if (method === "flatten") return value.arguments.forEach(visitFlattened)
    if (method === "forEach") {
      const callback = value.arguments[1]
      if (callback && callback.type !== "SpreadElement" && sqlStep(source, callback, "afterCommit") === owner) return
    }
    if (
      method === "all" ||
      method === "catchTags" ||
      method === "matchEffect"
    ) {
      const handlers = method !== "all"
      if (handlers && value.arguments.length === 2 && value.arguments[0]) visit(value.arguments[0])
      const input = handlers ? value.arguments.at(-1) : value.arguments[0]
      if (!input || input.type === "SpreadElement") return
      const items = resolveConst(source, input)
      if (items.type !== "ObjectExpression") return visit(items)
      for (const prop of items.properties) {
        if (prop.type === "Property") visit(prop.value)
      }
      return
    }
    if (method === "map" || method === "mapError" || method === "as") {
      if (value.arguments.length === 2 && value.arguments[0]) visit(value.arguments[0])
      return
    }
    value.arguments.forEach(visit)
  }
  visitSteps(roots)
  return found
}

export const noNetworkInTransaction = defineRule({
  meta: {
    type: "problem",
    messages: {
      network:
        "Move the network request outside the SQL transaction so it cannot hold a connection while waiting for a response."
    }
  },
  create(context) {
    const reported = new Set<ESTree.Node>()
    return {
      CallExpression(call) {
        const source = context.sourceCode
        const check = (
          body: readonly ESTree.Argument[],
          owner: ESTree.Node
        ) => {
          for (
            const node of requests(
              source,
              duringTransaction(source, body, owner),
              owner
            )
          ) {
            if (reported.has(node)) continue
            reported.add(node)
            context.report({ node, messageId: "network" })
          }
        }
        const direct = sqlStep(source, call.callee, "withTransaction")
        if (direct) return check(call.arguments, direct)
        const steps = pipeline(source, call)
        steps.forEach((step, index) => {
          if (!index || step.type === "SpreadElement") return
          const owner = sqlStep(source, step, "withTransaction")
          if (owner) check(steps.slice(0, index), owner)
        })
      }
    }
  }
})
