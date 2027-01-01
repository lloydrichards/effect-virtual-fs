import { defineRule, type ESTree as TSESTree } from "@oxlint/plugins"
import {
  collectEffectModuleNames,
  genFunction,
  moduleCallName,
  moduleMemberName,
  pipeReceiver,
  resolveInitializer,
  returnedExpressions
} from "../../../../effect/shared/effect-modules.ts"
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

type AssertionScope = "test" | "helper" | "plain"

type FunctionNode = TSESTree.Function | TSESTree.ArrowFunctionExpression

// Property tests fail when their callback returns false, including an Effect that succeeds with false.
function returnsPredicate(body: TSESTree.Node, unwrapEffect = true): boolean {
  if (body.type === "BlockStatement") {
    return someDescendant(
      body,
      (node) =>
        node.type === "ReturnStatement" && node.argument != null && returnsPredicate(node.argument, unwrapEffect),
      { skipFunctions: true }
    )
  }
  if (body.type === "BinaryExpression") {
    return ["==", "===", "!=", "!==", "<", ">", "<=", ">=", "in", "instanceof"].includes(body.operator)
  }
  if (body.type === "UnaryExpression") return body.operator === "!"
  if (
    !unwrapEffect || body.type !== "CallExpression" || body.callee.type !== "MemberExpression" ||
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

export const noAssertionlessTest = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Review tests without a recognized assertion, including local helpers and Effect tests."
    },
    schema: [],
    messages: {
      noAssertions: "No assertion recognized in \"{{title}}\". Check an observable result, error or state change."
    }
  },
  create(context) {
    const filename = context.physicalFilename || context.filename
    if (!isTestFile(filename)) return {}

    const tests: TestCall[] = []
    const functions = new Set<FunctionNode>()
    const methods = new Map<string, FunctionNode>()

    return {
      CallExpression(node): void {
        const test = getTestCall(node)
        if (test?.kind === "test") tests.push(test)
      },
      FunctionDeclaration(node): void {
        if (node.id) functions.add(node)
      },
      VariableDeclarator(node): void {
        if (
          node.id.type === "Identifier" &&
          (node.init?.type === "ArrowFunctionExpression" ||
            node.init?.type === "FunctionExpression")
        ) {
          functions.add(node.init)
        }
      },
      MethodDefinition(node): void {
        // Abstract/overload signatures (TSEmptyBodyFunctionExpression) have no body to inspect.
        if (node.key.type === "Identifier" && node.value.type === "FunctionExpression") {
          functions.add(node.value)
          methods.set(node.key.name, node.value)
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

        const helperBody = (node: TSESTree.Node) => {
          if (node.type !== "CallExpression" || node.callee.type !== "Identifier") return null
          const binding = resolveVariable(context.sourceCode, node.callee)?.defs[0]?.node
          if (
            binding?.type !== "VariableDeclarator" || binding.id.type !== "Identifier" ||
            binding.parent?.type !== "VariableDeclaration" || binding.parent.kind !== "const" ||
            binding.init?.type !== "CallExpression" || binding.init.arguments.length !== 1 ||
            moduleCallName(binding.init, names, "Effect") !== "fnUntraced"
          ) return null
          const fn = binding.init.arguments[0]
          return fn?.type === "FunctionExpression" && fn.generator ? fn.body : null
        }

        const isRunner = (step: TSESTree.Node) => {
          const runner = moduleMemberName(step, names, "Effect") ?? moduleCallName(step, names, "Effect")
          return runner !== null && /^run[A-Z]/.test(runner)
        }

        // A runner consumes the effect even if the result of the pipeline is discarded.
        const lazySource = (node: TSESTree.Node) => {
          let expression = node
          while (
            expression.type === "CallExpression" && expression.callee.type === "MemberExpression" &&
            !expression.callee.computed && expression.callee.property.type === "Identifier" &&
            expression.callee.property.name === "pipe" && expression.callee.object.type === "CallExpression"
          ) {
            if (expression.arguments.some(isRunner)) return null
            expression = expression.callee.object
          }
          return expression
        }

        // Neither defining a helper nor dropping an assertRead() effect runs its generator.
        const discardedEffect = (node: TSESTree.Node) => {
          if (moduleCallName(node, names, "Effect") === "fnUntraced") return true
          if (node.type !== "ExpressionStatement") return false
          const expression = lazySource(node.expression)
          if (expression === null) return false
          if (helperBody(expression) !== null) return true
          const name = moduleCallName(expression, names, "Effect")
          if (name !== null) return lazyEffects.has(name)
          if (expression.type !== "CallExpression" || expression.callee.type !== "MemberExpression") return false
          const { object, property, computed } = expression.callee
          return !computed && object.type === "Identifier" && object.name === "Effect" &&
            !resolveVariable(context.sourceCode, object) && property.type === "Identifier" &&
            lazyEffects.has(property.name)
        }

        // Resource helpers such as withTemp yield the result of their callback.
        // Merely passing a callback to sync or succeed leaves its returned Effect lazy.
        const consumesCallback = (call: TSESTree.CallExpression) => {
          if (moduleCallName(call, names, "Effect") === "suspend") return true
          if (call.callee.type !== "Identifier") return false
          const fn = resolveInitializer(context.sourceCode, call.callee)
          if (
            fn?.type !== "ArrowFunctionExpression" && fn?.type !== "FunctionDeclaration" &&
            fn?.type !== "FunctionExpression"
          ) return false
          const param = fn.params[0]
          if (param?.type !== "Identifier") return false
          return returnedExpressions(fn).some((value) => {
            const effect = lazySource(value)
            if (effect?.type !== "CallExpression") return false
            const inner = moduleCallName(effect, names, "Effect") === "scoped" ? effect.arguments[0] : effect
            const gen = inner && genFunction(inner, names)
            if (!gen?.generator || !gen.body) return false
            return someDescendant(
              gen.body,
              (node) =>
                node.type === "YieldExpression" && node.delegate && node.argument?.type === "CallExpression" &&
                node.argument.callee.type === "Identifier" &&
                resolveVariable(context.sourceCode, node.argument.callee)?.defs[0]?.name === param,
              { skipFunctions: true }
            )
          })
        }

        // Follow an Effect to its consumer. A yield only runs when its enclosing
        // generator runs, and returning an Effect from a generator does not run it.
        const consumed = (call: TSESTree.CallExpression, root: TSESTree.Node, mode: AssertionScope) => {
          let source = call
          while (true) {
            if (source === root) return mode === "test"
            const parent = source.parent
            if (parent?.type === "CallExpression" && parent.arguments[0] === source) {
              if (isRunner(parent)) return true
              if (moduleCallName(parent, names, "Effect") !== "scoped") return false
              source = parent
              continue
            }
            const pipe = parent?.parent
            if (pipe?.type === "CallExpression" && pipeReceiver(pipe) === source) {
              if (pipe.arguments.some(isRunner)) return true
              source = pipe
              continue
            }
            const yielded = parent?.type === "YieldExpression" && parent.delegate
            if (!yielded && parent?.type !== "ReturnStatement" && parent?.type !== "ArrowFunctionExpression") {
              return false
            }
            let owner: TSESTree.Node | undefined | null = parent
            while (
              owner && owner !== root && owner.type !== "FunctionExpression" &&
              owner.type !== "ArrowFunctionExpression" && owner.type !== "FunctionDeclaration"
            ) {
              owner = owner.parent
            }
            if (owner === root) return yielded ? mode === "helper" : mode === "test"
            const wrapper = owner?.parent
            if (wrapper?.type !== "CallExpression" || wrapper.arguments[0] !== owner) return false
            if (yielded ? moduleCallName(wrapper, names, "Effect") !== "gen" : !consumesCallback(wrapper)) return false
            source = wrapper
          }
        }

        const shadowedAssertion = (call: TSESTree.CallExpression) => {
          let id = call.callee
          while (id.type === "MemberExpression") id = id.object
          if (id.type !== "Identifier") return false
          const def = resolveVariable(context.sourceCode, id)?.defs[0]
          if (!def || def.type === "ImportBinding") return false
          if (bindings.has(id.name)) return def.node.parent?.parent !== program
          return def.type === "Parameter" && call.callee === id
        }

        // Local helpers that assert (directly, or through another asserting helper).
        const assertingHelpers = new Set<TSESTree.Node>()
        const containsAssertion = (
          root: TSESTree.Node,
          ctx: AssertionContext,
          mode: AssertionScope = "plain",
          visited = new Set<TSESTree.Node>()
        ): boolean =>
          someDescendant(root, (n) => {
            if (n.type === "ThrowStatement") return true
            if (n.type !== "CallExpression") return false
            const helper = helperBody(n)
            if (helper !== null) {
              if (visited.has(helper) || !consumed(n, root, mode)) return false
              visited.add(helper)
              return containsAssertion(helper, { bindings }, "helper", visited)
            }
            if (getAssertionKind(n, ctx) !== null && !shadowedAssertion(n)) return true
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
            if (n.callee.type === "Identifier") {
              const fn = resolveInitializer(context.sourceCode, n.callee)
              return fn !== null && assertingHelpers.has(fn)
            }
            if (
              n.callee.type !== "MemberExpression" || n.callee.object.type !== "ThisExpression" ||
              n.callee.property.type !== "Identifier"
            ) return false
            const method = methods.get(n.callee.property.name)
            return method !== undefined && assertingHelpers.has(method)
          }, {
            skipChildren(node) {
              if (node.type === "FunctionDeclaration") return true
              if (node.type !== "FunctionExpression" && node.type !== "ArrowFunctionExpression") {
                return discardedEffect(node)
              }
              const call = node.parent
              if (mode !== "helper") return call?.type === "VariableDeclarator"
              if (call?.type !== "CallExpression" || call.arguments[0] !== node) return true
              const generator = node.type === "FunctionExpression" && node.generator
              const name = moduleCallName(call, names, "Effect")
              if (generator ? name !== "gen" : name !== "sync" && !consumesCallback(call)) return true
              return !consumed(call, root, mode)
            }
          })

        for (let pass = 0; pass < 3; pass++) {
          let added = false
          for (const fn of functions) {
            if (assertingHelpers.has(fn) || !fn.body) continue
            if (containsAssertion(fn.body, { bindings, testContextNames: paramNames(fn) })) {
              assertingHelpers.add(fn)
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
          if (
            test.effect && test.property && returnedExpressions(test.callback).some((value) => {
              const helper = helperBody(value)
              return helper !== null && returnsPredicate(helper, false)
            })
          ) continue
          const ctx: AssertionContext = { bindings, testContextNames: paramNames(test.callback) }
          if (
            containsAssertion(test.callback.body, ctx, test.effect ? "test" : "plain") ||
            usesDoneAsAssertion(test.callback)
          ) {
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
