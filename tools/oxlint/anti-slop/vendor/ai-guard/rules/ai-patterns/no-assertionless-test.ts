import { defineRule, type ESTree as TSESTree } from "@oxlint/plugins"
import { collectEffectModuleNames, moduleCallName, moduleMemberName } from "../../../../effect/shared/effect-modules.ts"
import { resolveVariable } from "../../../../shared/scope.ts"
import { someDescendant } from "../../utils/ast-helpers.ts"
import { isTestFile } from "../../utils/file-context.ts"
import {
  type AssertionContext,
  collectAssertionBindings,
  getAssertionKind,
  getTestCall,
  type TestCall
} from "../../utils/test-patterns.ts"

/** Titles that state "not throwing" is the whole point of the test. */
const SMOKE_TEST_TITLE =
  /\b(?:does(?:n'?t| not) (?:throw|crash|fail|error)|(?:not|never) throws?|without (?:crashing|errors?|throwing|exceptions?|failing)|smoke)\b/i

/** Files driven by end-to-end runners, where actions auto-wait and fail by themselves. */
const E2E_MODULES = new Set(["@playwright/test", "playwright/test"])

const lazyEffects = new Set(["sync", "suspend", "gen", "promise", "try", "tryPromise", "callback"])

type FunctionNode = TSESTree.Function | TSESTree.ArrowFunctionExpression

// Property tests fail when their callback returns false, including an Effect that succeeds with false.
function returnsPredicate(body: TSESTree.Node): boolean {
  if (body.type === "BlockStatement") {
    return someDescendant(
      body,
      (node) => node.type === "ReturnStatement" && node.argument != null && returnsPredicate(node.argument),
      { skipFunctions: true }
    )
  }
  if (body.type === "BinaryExpression") {
    return ["==", "===", "!=", "!==", "<", ">", "<=", ">=", "in", "instanceof"].includes(body.operator)
  }
  if (body.type === "UnaryExpression") return body.operator === "!"
  if (
    body.type !== "CallExpression" || body.callee.type !== "MemberExpression" ||
    body.callee.object.type !== "Identifier" || body.callee.object.name !== "Effect" ||
    body.callee.property.type !== "Identifier"
  ) return false

  const value = body.arguments[0]
  if (!value) return false
  if (body.callee.property.name === "succeed") return returnsPredicate(value)
  return (body.callee.property.name === "gen" || body.callee.property.name === "sync") &&
    (value.type === "FunctionExpression" || value.type === "ArrowFunctionExpression") && value.body !== null &&
    returnsPredicate(value.body)
}

/** Mocha/Jasmine/Jest completion-callback parameter names. */
const DONE_PARAM_NAME = /^(?:done|cb|callback|next|finish)$/

function paramNames(fn: FunctionNode): Set<string> {
  const names = new Set<string>()
  for (const param of fn.params) if (param.type === "Identifier") names.add(param.name)
  return names
}

/**
 * Mocha/Jest callback tests: `app.on('x', done)`, `server.close(done)` or `{ end: done }`
 * only finish when the callback runs, so passing `done` along (or calling it from a
 * nested callback) is the assertion. A synchronous `done()` at the end asserts nothing.
 */
function usesDoneAsAssertion(callback: FunctionNode): boolean {
  const first = callback.params[0]
  if (first?.type !== "Identifier" || !callback.body) return false
  // Only completion callbacks; in it.each((row) => ...) the parameter is table data.
  if (!DONE_PARAM_NAME.test(first.name)) return false
  const done = first.name
  return someDescendant(callback.body, (n) => {
    if (n.type !== "Identifier" || n.name !== done) return false
    const parent = n.parent
    const isDirectCall = parent?.type === "CallExpression" && parent.callee === n
    if (!isDirectCall) return true
    let current: TSESTree.Node | null | undefined = parent.parent
    while (current && current !== callback) {
      if (
        current.type === "FunctionExpression" ||
        current.type === "ArrowFunctionExpression" ||
        current.type === "FunctionDeclaration"
      ) {
        return true
      }
      current = current.parent
    }
    return false
  })
}

function calleeName(node: TSESTree.CallExpression): string | null {
  if (node.callee.type === "Identifier") return node.callee.name
  if (
    node.callee.type === "MemberExpression" &&
    node.callee.object.type === "ThisExpression" &&
    node.callee.property.type === "Identifier"
  ) {
    return node.callee.property.name
  }
  return null
}

export const noAssertionlessTest = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Review tests without a recognized assertion, including local helpers and Effect tests."
    },
    schema: [],
    messages: {
      noAssertions:
        "Review test \"{{title}}\" for an observable outcome. No explicit assertion was recognized. A yielded operation may itself be the check."
    }
  },
  create(context) {
    const filename = context.physicalFilename || context.filename
    if (!isTestFile(filename)) return {}

    const tests: TestCall[] = []
    const functions = new Map<string, FunctionNode>()

    return {
      CallExpression(node): void {
        const test = getTestCall(node)
        if (test?.kind === "test") tests.push(test)
      },
      FunctionDeclaration(node): void {
        if (node.id) functions.set(node.id.name, node)
      },
      VariableDeclarator(node): void {
        if (
          node.id.type === "Identifier" &&
          (node.init?.type === "ArrowFunctionExpression" ||
            node.init?.type === "FunctionExpression")
        ) {
          functions.set(node.id.name, node.init)
        }
      },
      MethodDefinition(node): void {
        // Abstract/overload signatures (TSEmptyBodyFunctionExpression) have no body to inspect.
        if (node.key.type === "Identifier" && node.value.type === "FunctionExpression") {
          functions.set(node.key.name, node.value)
        }
      },

      "Program:exit"(program: TSESTree.Program): void {
        const isE2E = program.body.some(
          (s) =>
            s.type === "ImportDeclaration" &&
            typeof s.source.value === "string" &&
            E2E_MODULES.has(s.source.value)
        )
        if (isE2E) return

        const bindings = collectAssertionBindings(program)
        const names = collectEffectModuleNames(context.sourceCode)

        // Constructing a lazy Effect as a standalone statement never runs its callback.
        const discardedEffect = (node: TSESTree.Node) => {
          if (node.type !== "ExpressionStatement") return false
          let expression = node.expression
          while (
            expression.type === "CallExpression" && expression.callee.type === "MemberExpression" &&
            !expression.callee.computed && expression.callee.property.type === "Identifier" &&
            expression.callee.property.name === "pipe" && expression.callee.object.type === "CallExpression"
          ) {
            if (
              expression.arguments.some((step) => {
                const runner = moduleMemberName(step, names, "Effect") ?? moduleCallName(step, names, "Effect")
                return runner !== null && /^run[A-Z]/.test(runner)
              })
            ) return false
            expression = expression.callee.object
          }
          const name = moduleCallName(expression, names, "Effect")
          if (name !== null) return lazyEffects.has(name)
          if (expression.type !== "CallExpression" || expression.callee.type !== "MemberExpression") return false
          const { object, property, computed } = expression.callee
          return !computed && object.type === "Identifier" && object.name === "Effect" &&
            !resolveVariable(context.sourceCode, object) && property.type === "Identifier" &&
            lazyEffects.has(property.name)
        }

        // Local helpers that assert (directly, or through another asserting helper).
        const assertingHelpers = new Set<string>()
        const containsAssertion = (root: TSESTree.Node, ctx: AssertionContext): boolean =>
          someDescendant(root, (n) => {
            if (n.type === "ThrowStatement") return true
            if (n.type !== "CallExpression") return false
            if (getAssertionKind(n, ctx) !== null) return true
            // The docs browser commands own Playwright checks and fail the returned promise.
            if (
              n.callee.type === "MemberExpression" && n.callee.object.type === "Identifier"
              && (n.parent?.type === "ArrowFunctionExpression" || n.parent?.type === "ReturnStatement" ||
                n.parent?.type === "AwaitExpression")
            ) {
              const binding = resolveVariable(context.sourceCode, n.callee.object)?.defs[0]?.node
              if (
                binding?.type === "ImportSpecifier" && binding.imported.type === "Identifier"
                && binding.imported.name === "commands" && binding.parent?.type === "ImportDeclaration"
                && binding.parent.source.value === "vitest/browser"
              ) return true
            }
            const name = calleeName(n)
            return name !== null && assertingHelpers.has(name)
          }, { skipChildren: discardedEffect })

        for (let pass = 0; pass < 3; pass++) {
          let added = false
          for (const [name, fn] of functions) {
            if (assertingHelpers.has(name) || !fn.body) continue
            if (containsAssertion(fn.body, { bindings, testContextNames: paramNames(fn) })) {
              assertingHelpers.add(name)
              added = true
            }
          }
          if (!added) break
        }

        for (const test of tests) {
          if (!test.callback?.body || test.modifiers.has("todo") || test.modifiers.has("skip")) {
            continue
          }
          if (SMOKE_TEST_TITLE.test(test.title)) continue
          if (test.property && returnsPredicate(test.callback.body)) continue
          const ctx: AssertionContext = { bindings, testContextNames: paramNames(test.callback) }
          if (containsAssertion(test.callback.body, ctx) || usesDoneAsAssertion(test.callback)) {
            continue
          }
          context.report({
            node: test.node,
            messageId: "noAssertions",
            data: { title: test.title.slice(0, 60) }
          })
        }
      }
    }
  }
})

export default noAssertionlessTest
