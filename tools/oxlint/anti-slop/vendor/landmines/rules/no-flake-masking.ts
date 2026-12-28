import { defineRule } from "@oxlint/plugins"
import type { ESTree, SourceCode } from "@oxlint/plugins"

import { resolveVariable } from "../../../shared/scope.ts"
import { reportViolations } from "../lib/report.ts"

const testFunctions = new Set(["test", "it", "describe", "suite"])
const configTimeouts = new Set(["testTimeout", "hookTimeout"])
const testTimeouts = new Set(["timeout"])

function keyName(property: ESTree.Node) {
  if (property.type !== "Property" || property.computed) {
    return null
  }

  if (property.key.type === "Identifier") {
    return property.key.name
  }

  return property.key.type === "Literal" ? String(property.key.value) : null
}

function rootName(initial: ESTree.Node) {
  let node = initial

  while (node.type === "MemberExpression" || node.type === "CallExpression") {
    node = node.type === "MemberExpression" ? node.object : node.callee
  }

  return node.type === "Identifier" ? node.name : null
}

function memberName(node: ESTree.Node) {
  return node.type === "MemberExpression" && !node.computed && node.property.type === "Identifier"
    ? node.property.name
    : null
}

function effectRetry(source: SourceCode, callee: ESTree.Node): boolean {
  const member = callee.type === "MemberExpression" && memberName(callee) === "flakyTest"
  const binding = member ? callee.object : callee
  if (binding.type !== "Identifier") return false
  const definition = resolveVariable(source, binding)?.defs[0]
  if (
    definition?.type !== "ImportBinding" || definition.parent?.type !== "ImportDeclaration" ||
    definition.parent.source.value !== "@effect/vitest"
  ) return false
  if (definition.node.type === "ImportNamespaceSpecifier") return member
  return definition.node.type === "ImportSpecifier" && definition.node.imported.type === "Identifier" &&
    definition.node.imported.name === (member ? "it" : "flakyTest")
}

function testCall(node: ESTree.CallExpression) {
  const name = rootName(node.callee)
  const member = memberName(node.callee)

  return (
    name !== null &&
    testFunctions.has(name) &&
    member !== "each" &&
    member !== "for" &&
    member !== "extend" &&
    member !== "scoped" &&
    member !== "override"
  )
}

function configCall(node: ESTree.CallExpression) {
  return (
    node.callee.type === "MemberExpression" &&
    node.callee.object.type === "Identifier" &&
    node.callee.object.name === "vi" &&
    memberName(node.callee) === "setConfig"
  )
}

// A larger timeout can be essential for real database, network or runtime probes.
const check = (timeoutsOnly: boolean) =>
  defineRule({
    meta: {
      type: "problem",
      schema: [],
      docs: {
        description: "Fix flaky tests at their cause instead of retrying them or raising their timeouts."
      },
      messages: {
        retry: "Remove test retries and wait for the event the test depends on.",
        timeout: "Review whether this timeout covers a runtime requirement or hides a missing readiness signal."
      }
    },
    create(context) {
      const timeouts: ESTree.Node[] = []

      function inspect(node: ESTree.Node | undefined, keys: ReadonlySet<string>) {
        if (node?.type !== "ObjectExpression") {
          return
        }

        for (const property of node.properties) {
          const key = keyName(property)

          if (
            !timeoutsOnly && key === "retry" &&
            !(property.type === "Property" && property.value.type === "Literal" && property.value.value === 0)
          ) {
            context.report({ node: property, messageId: "retry" })
          } else if (key !== null && keys.has(key)) {
            timeouts.push(property)
          }
        }
      }

      return {
        CallExpression(node) {
          if (!timeoutsOnly && effectRetry(context.sourceCode, node.callee)) {
            context.report({ node, messageId: "retry" })
            return
          }

          if (configCall(node)) {
            inspect(node.arguments[0], configTimeouts)

            return
          }

          if (!testCall(node)) {
            return
          }

          // Effect property tests place the arbitraries before the callback and options.
          if (memberName(node.callee) === "prop") {
            const options = node.arguments[3]
            inspect(options, testTimeouts)
            if (options && options.type !== "ObjectExpression") timeouts.push(options)
            return
          }

          const [, second, third] = node.arguments

          inspect(second, testTimeouts)

          inspect(third, testTimeouts)

          if (
            third !== undefined &&
            second?.type !== "ObjectExpression" &&
            third.type !== "ObjectExpression" &&
            third.type !== "ArrowFunctionExpression" &&
            third.type !== "FunctionExpression"
          ) {
            timeouts.push(third)
          }
        },
        "Program:exit"() {
          if (timeoutsOnly) reportViolations(context, timeouts, "timeout")
        },
        Property(node) {
          if (keyName(node) === "test" && node.value.type === "ObjectExpression") {
            inspect(node.value, configTimeouts)
          }
        }
      }
    }
  })

export const noFlakeMasking = check(false)
export const reviewTimeout = check(true)
