/// <reference types="bun" />
/// <reference lib="esnext.collection" />

import * as Schema from "effect/Schema"
import { execFileSync } from "node:child_process"
import ts from "typescript-js"
import coverage from "../oxlint/coverage.json" with { type: "json" }
import { root } from "./repository.mjs"

// Parse policy as data with the same pinned compiler as the dependency checker.
// Never import code from the comparison tree.
const printer = ts.createPrinter({ removeComments: true })

/** @param {ts.Node} node */
const render = (node) => printer.printNode(ts.EmitHint.Unspecified, node, node.getSourceFile())

const strict = new Set([
  "strict",
  "allowJs",
  "checkJs",
  "noImplicitAny",
  "noImplicitThis",
  "strictBindCallApply",
  "strictBuiltinIteratorReturn",
  "strictFunctionTypes",
  "strictNullChecks",
  "strictPropertyInitialization",
  "alwaysStrict",
  "useUnknownInCatchVariables",
  "exactOptionalPropertyTypes",
  "noFallthroughCasesInSwitch",
  "noImplicitOverride",
  "noImplicitReturns",
  "noPropertyAccessFromIndexSignature",
  "noUncheckedIndexedAccess",
  "noUnusedLocals",
  "noUnusedParameters",
  "forceConsistentCasingInFileNames"
])

const strings = Schema.Array(Schema.String)

const stringMap = Schema.Record(Schema.String, Schema.String)

const isCoverage = Schema.is(Schema.Record(Schema.String, Schema.Union([Schema.Literals(["all", "audit"]), strings])))

const isPackage = Schema.is(Schema.Struct({ scripts: Schema.optionalKey(stringMap) }))

const isEffectPlugin = Schema.is(Schema.Struct({
  diagnosticSeverity: Schema.optionalKey(stringMap),
  overrides: Schema.optionalKey(Schema.Array(Schema.Unknown)),
  allowedExperimentalApis: Schema.optionalKey(strings)
}))

const Compiler = Schema.Struct({
  extends: Schema.optionalKey(Schema.Union([Schema.String, strings])),
  include: Schema.optionalKey(strings),
  files: Schema.optionalKey(strings),
  references: Schema.optionalKey(Schema.Array(Schema.Unknown)),
  exclude: Schema.optionalKey(strings),
  compilerOptions: Schema.optionalKey(Schema.Struct({
    plugins: Schema.optionalKey(Schema.Array(Schema.Struct({ name: Schema.String })))
  }))
})

// Inspect the original object. Narrowing must preserve every compiler flag and nested override.
const isCompiler = Schema.is(Compiler)

/** @type {Array<"include" | "files" | "references">} */
const inputs = ["include", "files", "references"]

/**
 * @param {typeof Compiler.Type} config
 * @param {Set<string>} required
 * @param {Set<string>} exceptions
 */
function compiler(config, required, exceptions) {
  const options = config.compilerOptions ?? {}

  /** @type {Array<[string, unknown]>} */
  const flags = Object.entries(options)

  for (const [key, value] of flags) {
    const enablesCheck = strict.has(key)

    if (!enablesCheck && key !== "noCheck" && key !== "skipLibCheck") continue

    if (typeof value !== "boolean") throw new Error("Expected a boolean for " + key)

    if (value === enablesCheck) required.add(key)
    else exceptions.add(key)
  }

  if (!config.include && !config.files) required.add("implicit project inputs")

  if (config.extends) required.add("extends " + JSON.stringify(config.extends))

  for (const key of inputs) {
    for (const entry of config[key] ?? []) required.add(key + " " + JSON.stringify(entry))
  }

  for (const entry of config.exclude ?? []) exceptions.add("exclude " + entry)

  for (const plugin of options.plugins ?? []) {
    if (plugin.name !== "@effect/language-service") continue

    if (!isEffectPlugin(plugin)) throw new Error("Invalid Effect plugin policy")
    required.add(plugin.name)

    for (const [name, value] of Object.entries(plugin.diagnosticSeverity ?? {})) {
      const target = value === "error" ? required : exceptions
      target.add("Effect " + name + " " + value)
    }

    for (const override of plugin.overrides ?? []) exceptions.add("Effect override " + JSON.stringify(override))

    for (const name of plugin.allowedExperimentalApis ?? []) exceptions.add("experimental " + name)
  }
}

/**
 * @param {string} file
 * @param {string} source
 * @param {Set<string>} required
 * @param {Set<string>} exceptions
 */
function jsonPolicy(file, source, required, exceptions) {
  if (!source) return
  const parsed = ts.parseConfigFileTextToJson(file, source)
  /** @type {unknown} */
  const config = parsed.config

  if (parsed.error) throw new Error("Invalid policy " + file)

  if (file === "tools/oxlint/coverage.json") {
    if (!isCoverage(config)) throw new Error("Invalid policy " + file)

    for (const [id, scope] of Object.entries(config)) {
      if (scope === "audit") continue
      required.add("enforce " + id)

      if (scope === "all") required.add("all " + id)
      else for (const area of scope) required.add("area " + id + " " + area)
    }
  } else if (file.endsWith("package.json")) {
    if (!isPackage(config)) throw new Error("Invalid policy " + file)

    for (const [name, script] of Object.entries(config.scripts ?? {})) {
      if (!/^(?:check|validate|lint|type-check|test|docs:check|format:check|prepare)(?:$|:)/.test(name)) continue

      for (const command of script.split("&&")) required.add(name + " " + command.trim())
    }
  } else {
    if (!isCompiler(config)) throw new Error("Invalid policy " + file)
    compiler(config, required, exceptions)
  }
}

/** @param {ts.Node | undefined} node */
const literalText = (node) => node && "text" in node && typeof node.text === "string" ? node.text : ""

/**
 * @param {ts.ObjectLiteralExpression} object
 * @param {string} key
 */
function initializer(object, key) {
  for (const item of object.properties) {
    if (ts.isPropertyAssignment(item) && literalText(item.name) === key) return item.initializer
  }
}

/** @typedef {Map<string, Array<Set<string>>>} ProtectedFiles */

/**
 * @param {ts.SourceFile} tree
 * @param {Set<string>} required
 * @param {Set<string>} exceptions
 * @param {ProtectedFiles} protectedFiles
 * @param {Readonly<Record<string, unknown>>} promoted
 */
function oxlint(tree, required, exceptions, protectedFiles, promoted) {
  /** @param {ts.Expression} node */
  const entries = (node) => ts.isArrayLiteralExpression(node) ? node.elements : [node]

  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isPropertyAssignment(node)) {
      const key = literalText(node.name)
      const value = node.initializer

      if (["rules", "options", "categories"].includes(key)) {
        const files = initializer(node.parent, "files")
        const scope = files ? render(files) : key
        const excluded = initializer(node.parent, "excludeFiles")

        if (!ts.isObjectLiteralExpression(value)) throw new Error("Expected literal " + key)

        for (const property of value.properties) {
          if (scope === "rules" && ts.isSpreadAssignment(property) && render(property.expression) === "ratchet.rules") {
            for (const [id, status] of Object.entries(promoted)) {
              if (status === "all") required.add("rules " + JSON.stringify(id) + ": \"error\"")
            }
          }

          const severity = ts.isPropertyAssignment(property) ? literalText(entries(property.initializer)[0]) : ""
          const target = ["off", "warn", "0", "1"].includes(severity) ? exceptions : required
          const declaration = scope + " " + render(property)
          target.add(declaration)

          // Two overrides can share a file glob and enforce different rules.
          const patterns = new Set(excluded ? entries(excluded).map(render) : [])

          if (target === exceptions) {
            // Distinct globs can protect the same file. Keep each override's exclusions together.
            const groups = protectedFiles.get(declaration) ?? []
            groups.push(patterns)
            protectedFiles.set(declaration, groups)
          } else {
            for (const pattern of patterns) exceptions.add(declaration + " excludeFiles " + pattern)
          }
        }
      }

      if (["extends", "plugins", "jsPlugins", "ignorePatterns", "overrides"].includes(key)) {
        for (const item of entries(value)) {
          if (key === "overrides" && ts.isObjectLiteralExpression(item)) continue
          const target = key === "ignorePatterns" ? exceptions : required
          target.add(key + " " + render(item))
        }
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(tree)
}

const isDirective = Schema.is(Schema.Struct({ end: Schema.Int }))

// Read actual comment trivia. A string containing a fixture directive is not a suppression.
/**
 * @param {ts.SourceFile} tree
 * @param {Set<string>} exceptions
 */
function directives(tree, exceptions) {
  const seen = new Set()
  const lines = tree.text.split(/\r?\n/)
  /** @type {Map<string, number>} */
  const totals = new Map()

  /**
   * @param {number} start
   * @param {number} end
   */
  function comment(start, end) {
    if (seen.has(start)) return
    seen.add(start)
    const raw = tree.text.slice(start, end)
    // TypeScript also reads triple-slash directives and the last line of a block comment.
    const last = raw.slice(raw.lastIndexOf("\n") + 1).trimStart()
    const directiveLine = raw.startsWith("//") ? raw.replace(/^\/\/\/?/, "") : last.replace(/^[*/]+/, "")
    const text = (/^\s*@ts-/.test(directiveLine) ? directiveLine : raw.slice(2)).replace(/\*\/$/, "").trim()

    const match =
      /^(?:(?:eslint|oxlint)-disable(?:-next-line|-line)?|@effect-diagnostics(?:-next-line)?|@ts-(?:ignore|nocheck|expect-error))\b/
        .exec(text)

    if (!match) return
    const directive = match[0]

    if (directive === "@ts-nocheck") {
      if (!("checkJsDirective" in tree)) throw new Error("Missing TypeScript directive metadata")
      const check = tree.checkJsDirective

      if (check === undefined) return

      if (!isDirective(check)) {
        throw new Error("Invalid TypeScript directive metadata")
      }

      if (check.end !== end) return
    }

    const [targets, reason] = text.slice(directive.length).trim().split(/\s+--\s+/, 2)
    const negative = directive === "@ts-expect-error"

    if (negative && targets.replace(/^[-: ]+/, "").length >= 3) return

    if (targets && reason?.trim() && !directive.startsWith("@ts-")) return
    const line = tree.getLineAndCharacterOfPosition(end).line

    const target = directive.endsWith("next-line") || directive.startsWith("@ts-")
      ? lines[line + 1]
      : directive.endsWith("-line")
      ? lines[line]
      : ""

    const key = text + " " + (target ?? "").trim()
    const count = (totals.get(key) ?? 0) + 1
    totals.set(key, count)
    exceptions.add("unexplained suppression " + key + " #" + count)
  }

  /** @param {ts.Node} node */
  const visit = (node) => {
    ts.forEachLeadingCommentRange(tree.text, node.pos, comment)
    ts.forEachTrailingCommentRange(tree.text, node.end, comment)
    ts.forEachChild(node, visit)
  }

  visit(tree)
}

/**
 * @param {string} file
 * @param {string} source
 * @param {Readonly<Record<string, unknown>>} promoted
 */
function policy(file, source, promoted = {}) {
  /** @type {Set<string>} */
  const required = new Set()
  /** @type {Set<string>} */
  const exceptions = new Set()
  /** @type {ProtectedFiles} */
  const protectedFiles = new Map()

  if (file.endsWith(".json")) jsonPolicy(file, source, required, exceptions)
  else if (
    source &&
    (file === "oxlint.config.ts" || file === "tools/checks/validate.mjs" ||
      /(?:lint-disable|@ts-|@effect-diagnostics)/.test(source))
  ) {
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)

    if (file === "oxlint.config.ts") {
      if (!("parseDiagnostics" in tree) || !Array.isArray(tree.parseDiagnostics) || tree.parseDiagnostics.length) {
        throw new Error("Cannot read Oxlint config")
      }

      oxlint(tree, required, exceptions, protectedFiles, promoted)
    }

    if (file === "tools/checks/validate.mjs") {
      /** @param {ts.Node} node */
      const visit = (node) => {
        if (ts.isPropertyAssignment(node) && literalText(node.name) === "command") {
          required.add("phase " + render(node.initializer))
        }

        ts.forEachChild(node, visit)
      }

      visit(tree)
    }

    directives(tree, exceptions)
  }

  return { required, exceptions, protectedFiles }
}

/**
 * @param {string} file
 * @param {string} before
 * @param {string} after
 * @param {Readonly<Record<string, unknown>>} promoted
 */
export function regressions(file, before, after, promoted = {}) {
  /** @param {"base" | "head"} revision */
  function readPolicy(revision) {
    try {
      return revision === "base" ? policy(file, before) : policy(file, after, promoted)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      throw new Error(`${file} (${revision}): ${message}`, { cause })
    }
  }

  const base = readPolicy("base")
  const head = readPolicy("head")
  const issues = []

  for (const item of base.required) {
    if (item.startsWith("area ") && head.required.has("all " + item.split(" ")[1])) continue

    if (!head.required.has(item)) issues.push("Lost check " + item)
  }

  for (const item of head.exceptions) {
    if (!base.exceptions.has(item)) issues.push("Added exception " + item)
  }

  for (const [declaration, groups] of head.protectedFiles) {
    const previous = base.protectedFiles.get(declaration)

    if (!previous) continue

    // Each surviving exemption must be at least as narrow as one of the old exemptions.
    if (groups.some((patterns) => !previous.some((old) => old.isSubsetOf(patterns)))) {
      issues.push("Expanded exception " + declaration + " lost exclusions")
    }
  }

  return issues
}

if (import.meta.main) {
  /** @param {...string} args */
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" })
  const base = git("merge-base", "--", Bun.env.ANTI_SLOP_BASE || "HEAD", "HEAD").trim()
  const previous = new Set(git("ls-tree", "-rz", "--name-only", base).split("\0"))

  const paths = new Set([
    ...git("diff", "--name-only", "--no-renames", "-z", base, "--").split("\0"),
    ...git("ls-files", "--others", "--exclude-standard", "-z").split("\0")
  ])

  for (const file of paths) {
    if (
      !/(?:\.[cm]?[jt]sx?$|(?:^|\/)(?:package|tsconfig[^/]*?)\.json$|^packages\/config-typescript\/.*\.json$|^tools\/oxlint\/coverage\.json$)/
        .test(file)
    ) continue

    if (/^packages\/effect-preview\/(?:src|test|typetest)\//.test(file)) continue
    const before = previous.has(file) ? git("show", base + ":" + file) : ""
    const source = Bun.file(file)
    const after = await source.exists() ? await source.text() : ""

    for (const issue of regressions(file, before, after, coverage)) {
      console.error(file + ": " + issue)
      process.exitCode = 1
    }
  }
}
