import { defineRule } from "@oxlint/plugins"
import type { ESTree, SourceCode } from "@oxlint/plugins"

import { memberWritten, resolveConst, wrapped } from "../../../effect/shared/static-values.ts"
import { resolveVariable } from "../../../shared/scope.ts"
import { reportViolations } from "../lib/report.ts"

const testFunctions = new Set(["test", "it", "describe", "suite"])
const testModules = new Set(["@effect/vitest", "vitest", "node:test", "bun:test", "@jest/globals"])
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

function testRoot(source: SourceCode, initial: ESTree.Node) {
  let node = initial
  let firstMember: string | null = null

  while (node.type === "MemberExpression" || node.type === "CallExpression") {
    if (node.type === "MemberExpression") firstMember = memberName(node)
    node = node.type === "MemberExpression" ? node.object : node.callee
  }

  if (node.type !== "Identifier") return null
  const binding = resolveVariable(source, node)?.defs[0]
  if (binding?.type !== "ImportBinding") return node.name
  if (binding.parent?.type !== "ImportDeclaration" || !testModules.has(binding.parent.source.value)) return null
  if (binding.node.type === "ImportDefaultSpecifier" && binding.parent.source.value === "node:test") return "test"
  if (binding.node.type === "ImportNamespaceSpecifier") return firstMember
  return binding.node.type === "ImportSpecifier" && binding.node.imported.type === "Identifier"
    ? binding.node.imported.name
    : null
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

function testCall(source: SourceCode, node: ESTree.CallExpression) {
  const name = testRoot(source, node.callee)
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

function configFactory(source: SourceCode, callee: ESTree.Node) {
  const object = callee.type === "MemberExpression" ? callee.object : callee
  if (object.type !== "Identifier") return false
  const binding = resolveVariable(source, object)?.defs[0]
  if (
    binding?.type !== "ImportBinding" || binding.parent?.type !== "ImportDeclaration" ||
    (binding.parent.source.value !== "vitest/config" && binding.parent.source.value !== "vite")
  ) return false
  const name = binding.node.type === "ImportNamespaceSpecifier"
    ? memberName(callee)
    : callee === object && binding.node.type === "ImportSpecifier" && binding.node.imported.type === "Identifier"
    ? binding.node.imported.name
    : null
  return name === "defineConfig" || name === "defineProject"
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
      const reported = new Set<ESTree.Node>()
      const configs = new Set<ESTree.Node>()
      const configFile = /(?:^|[\\/])(?:vite|vitest)(?:\.[^\\/]+)?\.config\.[cm]?[jt]s$/.test(context.filename)

      // Follow only values that supply configuration. Other fields can contain arbitrary application data.
      function inspectConfig(input: ESTree.Argument | undefined): void {
        if (!input || input.type === "SpreadElement") return
        const node = resolveConst(context.sourceCode, input)
        if (configs.has(node)) return
        configs.add(node)

        if (node.type === "ConditionalExpression") {
          inspectConfig(node.consequent)
          inspectConfig(node.alternate)
        } else if (
          node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression" ||
          node.type === "FunctionDeclaration"
        ) {
          if (!node.body) return
          if (node.body.type !== "BlockStatement") return inspectConfig(node.body)
          for (const statement of node.body.body) {
            if (statement.type === "ReturnStatement" && statement.argument) inspectConfig(statement.argument)
          }
        } else if (node.type === "ObjectExpression") {
          for (const property of node.properties) {
            if (property.type === "Property" && keyName(property) === "test") inspect(property.value, configTimeouts)
          }
        }
      }

      function inspect(argument: ESTree.Argument | undefined, keys: ReadonlySet<string>): boolean {
        if (!argument || argument.type === "SpreadElement") return false
        const node = resolveConst(context.sourceCode, argument)
        if (node.type !== "ObjectExpression") return false
        const binding = wrapped(node).parent
        if (
          binding?.type === "VariableDeclarator" && binding.id.type === "Identifier" &&
          memberWritten(context.sourceCode, binding.id, argument.range[0])
        ) return false

        for (const property of node.properties) {
          if (reported.has(property)) continue
          const key = keyName(property)

          if (keys === configTimeouts && key === "projects" && property.type === "Property") {
            const projects = resolveConst(context.sourceCode, property.value)
            if (projects.type === "ArrayExpression") {
              for (const project of projects.elements) {
                if (project) inspectConfig(project)
              }
            }
          }

          if (
            !timeoutsOnly && key === "retry" &&
            !(property.type === "Property" && property.value.type === "Literal" && property.value.value === 0)
          ) {
            reported.add(property)
            context.report({ node: property, messageId: "retry" })
          } else if (key !== null && keys.has(key)) {
            reported.add(property)
            timeouts.push(property)
          }
        }
        return true
      }

      return {
        CallExpression(node) {
          if (!timeoutsOnly && effectRetry(context.sourceCode, node.callee)) {
            context.report({ node, messageId: "retry" })
            return
          }

          if (configFactory(context.sourceCode, node.callee)) return inspectConfig(node.arguments[0])

          if (configCall(node)) {
            inspect(node.arguments[0], configTimeouts)

            return
          }

          if (!testCall(context.sourceCode, node)) {
            return
          }

          // Effect property tests place the arbitraries before the callback and options.
          if (memberName(node.callee) === "prop") {
            const options = node.arguments[3]
            if (options && !inspect(options, testTimeouts)) timeouts.push(options)
            return
          }

          const [, second, third] = node.arguments

          const optionsBeforeCallback = inspect(second, testTimeouts)
          const optionsAfterCallback = inspect(third, testTimeouts)

          if (
            third !== undefined &&
            !optionsBeforeCallback &&
            !optionsAfterCallback &&
            third.type !== "ArrowFunctionExpression" &&
            third.type !== "FunctionExpression"
          ) {
            timeouts.push(third)
          }
        },
        "Program:exit"() {
          if (timeoutsOnly) reportViolations(context, timeouts, "timeout")
        },
        ExportDefaultDeclaration(node) {
          if (configFile && node.declaration.type !== "TSInterfaceDeclaration") inspectConfig(node.declaration)
        },
        AssignmentExpression(node) {
          if (
            configFile && node.left.type === "MemberExpression" && node.left.object.type === "Identifier" &&
            node.left.object.name === "module" && memberName(node.left) === "exports"
          ) inspectConfig(node.right)
        }
      }
    }
  })

export const noFlakeMasking = check(false)
export const reviewTimeout = check(true)
