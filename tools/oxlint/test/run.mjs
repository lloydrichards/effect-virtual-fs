import * as Schema from "effect/Schema"
import { strict as assert } from "node:assert"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

import policy from "../../../oxlint.config.ts"
import boundaryAudit from "../boundary-audit.config.ts"
import coverage from "../coverage.json" with { type: "json" }

import { ruleCases } from "./cases.mjs"
import { checkCustomLintIntegration } from "./integration.mjs"
import { diagnosticFields } from "./root-fixtures.mjs"

const root = path.resolve(import.meta.dirname, "../../..")

const oxlint = path.join(root, "node_modules/.bin/oxlint")

const plugins = new Set(policy.jsPlugins.map(({ name }) => name))

/**
 * @param {import("oxlint").OxlintConfig} config
 * @returns {string[]}
 */
function customRules(config) {
  return [
    ...(config.extends ?? []).flatMap(customRules),
    ...[config.rules, ...(config.overrides ?? []).map((override) => override.rules)].flatMap((rules) =>
      Object.entries(rules ?? {}).flatMap(([name, value]) =>
        plugins.has(name.split("/")[0]) && value !== "off" ? [name] : []
      )
    )
  ]
}

const enabledRules = [...new Set([...customRules(policy), ...customRules(boundaryAudit), ...Object.keys(coverage)])]

assert.deepEqual(
  Object.keys(ruleCases).sort((a, b) => a.localeCompare(b)),
  enabledRules.sort((a, b) => a.localeCompare(b)),
  "Every custom or registered rule needs accepted and rejected fixtures"
)

const isReport = Schema.is(Schema.Struct({
  number_of_files: Schema.Int,
  diagnostics: Schema.Array(Schema.Struct({
    ...diagnosticFields,
    code: Schema.String,
    labels: Schema.NonEmptyArray(Schema.Struct({ span: Schema.Struct({ line: Schema.Int }) }))
  }))
}))

/**
 * @param {import("bun").SyncSubprocess<"pipe", "pipe">} result
 * @param {string} file
 */
const parseReport = (result, file, expectedFiles = 1) => {
  assert(result.exitCode === 0 || result.exitCode === 1, `Oxlint crashed for ${file}: ${result.stderr.toString()}`)
  /** @type {unknown} */
  const report = JSON.parse(result.stdout.toString())
  assert(isReport(report), `Malformed Oxlint report for ${file}: ${result.stdout.toString()}`)
  assert.equal(report.number_of_files, expectedFiles, `Unexpected file count for ${file}`)
  assert.equal(
    result.exitCode,
    report.diagnostics.length === 0 ? 0 : 1,
    `Oxlint exit code disagrees with diagnostics for ${file}`
  )

  return report.diagnostics
}

const directory = await mkdtemp(path.join(tmpdir(), "vfs-lint-policy-"))

let fixtures = 0

try {
  const configPath = path.join(directory, "oxlint.json")
  await mkdir(path.join(directory, "src"))

  for (const [rule, entry] of Object.entries(ruleCases)) {
    const { filename, ...cases } = { filename: "case.ts", ...entry }

    const config = {
      jsPlugins: policy.jsPlugins.filter((plugin) => rule.startsWith(plugin.name + "/")).map((plugin) => ({
        ...plugin,
        specifier: path.resolve(root, plugin.specifier)
      })),
      plugins: policy.plugins,
      categories: { correctness: "off" },
      rules: { [rule]: "error" }
    }

    await writeFile(configPath, JSON.stringify(config))
    const code = rule.replace("/", "(") + ")"

    assert.deepEqual(Object.keys(cases).sort(), ["invalid", "valid"], `${rule} needs both fixture groups`)

    for (const [kind, sources] of Object.entries(cases)) {
      assert(Array.isArray(sources) && sources.length > 0, `${rule} needs ${kind} fixtures`)

      for (const [index, fixture] of sources.entries()) {
        const source = typeof fixture === "string" ? fixture : fixture.source
        const filePath = path.join(directory, typeof fixture === "string" ? filename : fixture.filename ?? filename)
        await writeFile(filePath, source + "\n")

        const result = Bun.spawnSync([
          oxlint,
          ...(rule.startsWith("typescript/") ? ["--type-aware"] : []),
          "--config",
          configPath,
          "--disable-nested-config",
          "--format",
          "json",
          filePath
        ], { cwd: root })

        const diagnostics = parseReport(result, `${rule} ${kind} ${index + 1}`)
        const expected = kind === "valid" ? [] : [code]
        assert.deepEqual(
          diagnostics.map((diagnostic) => diagnostic.code),
          expected,
          `${rule} ${kind} ${index + 1}: ${source}\n${JSON.stringify(diagnostics)}`
        )
        fixtures++
      }
    }
  }

  const scopedConfigPath = path.join(directory, "oxlint.config.ts")
  await writeFile(
    scopedConfigPath,
    `import path from "node:path"
import policy from ${JSON.stringify(path.join(root, "oxlint.config.ts"))}
export default {
  ...policy,
  jsPlugins: policy.jsPlugins.map(plugin => ({
    ...plugin,
    specifier: path.resolve(${JSON.stringify(root)}, plugin.specifier)
  }))
}
`
  )
  await symlink(path.join(root, "node_modules"), path.join(directory, "node_modules"))

  const libraryFiles = [
    "packages/core/src/internal/tracing.ts",
    "packages/memory/src/tracing.ts",
    "packages/nfs/src/tracing.ts",
    "packages/node/src/tracing.ts",
    "packages/persistence/src/tracing.ts"
  ]

  const allowedFiles = [
    "apps/docs/examples/tracing.ts",
    "apps/demo-overlay/src/tracing.ts",
    "packages/core/examples/tracing.ts",
    "packages/core/src/examples/tracing.ts",
    "packages/core/src/tracing.test.ts",
    "packages/core/test/tracing.ts"
  ]

  const generatedFile = "packages/effect-preview/src/tracing.ts"
  const lintedFiles = [...libraryFiles, ...allowedFiles]

  for (const filename of [...lintedFiles, generatedFile]) {
    await mkdir(path.join(directory, path.dirname(filename)), { recursive: true })
    await writeFile(
      path.join(directory, filename),
      `import { Effect, Stream } from "effect"

Effect.fn("scope")

Effect.withSpan("scope")

Stream.withSpan("scope")
`
    )
  }

  const scopeOptions = [oxlint, "--config", scopedConfigPath, "--disable-nested-config"]
  const paths = [...lintedFiles, generatedFile]
  const participation = Bun.spawnSync([...scopeOptions, "--debug", "files", ...paths], { cwd: directory })
  assert.equal(participation.exitCode, 0, participation.stderr.toString())
  assert.deepEqual(participation.stdout.toString().trim().split("\n").sort(), [...lintedFiles].sort())

  const scopedResult = Bun.spawnSync([...scopeOptions, "--format", "json", ...paths], { cwd: directory })
  const scopedDiagnostics = parseReport(scopedResult, "package tracing scope", lintedFiles.length)
  assert.deepEqual(
    scopedDiagnostics
      .filter(({ code }) => code === "anti-slop-effect(no-package-spans)")
      .map(({ filename }) => filename)
      .sort(),
    libraryFiles.flatMap((filename) => [filename, filename, filename]).sort()
  )
} finally {
  await rm(directory, { recursive: true, force: true })
}

await checkCustomLintIntegration()

console.log(`Lint policy passed: ${enabledRules.length} rules, ${fixtures} isolated fixtures.`)

// Tag fixtures live under the workspace so their Effect imports resolve.
const cache = path.join(root, ".cache")

await mkdir(cache, { recursive: true })

const typedDirectory = await mkdtemp(path.join(cache, "vfs-tag-policy-"))

try {
  const configPath = path.join(typedDirectory, "oxlint.json")
  const filePath = path.join(typedDirectory, "tag-ownership.ts")
  await writeFile(
    configPath,
    JSON.stringify({
      jsPlugins: policy.jsPlugins.map((plugin) => ({ ...plugin, specifier: path.resolve(root, plugin.specifier) })),
      plugins: policy.plugins,
      categories: { correctness: "off" },
      rules: {
        "effecttsgo/catch-all-tag-dispatch-to-catch-tag": "error",
        "effecttsgo/catch-if-tag-to-catch-tag": "error",
        "anti-slop-effect/no-manual-effect-error-tag": "error",
        "anti-slop-effect/no-manual-tag-comparison": "error"
      }
    })
  )

  for (const identifier of ["Effect", "E"]) {
    await writeFile(
      filePath,
      `
import { Effect${identifier === "E" ? " as E" : ""} } from "effect"
declare const task: ${identifier}.Effect<never, { readonly _tag: "Missing"; readonly reason: { readonly _tag: "A" | "B" } } | { readonly _tag: "Other"; readonly reason: { readonly _tag: "A" | "B" } }>
declare const state: { readonly _tag: "Closed" | "Open" }
export const direct = ${identifier}.catch(task, error => error._tag === "Missing" ? ${identifier}.succeed(1) : ${identifier}.fail(error))
export const predicate = ${identifier}.catchIf(task, error => error._tag === "Missing", () => ${identifier}.succeed(1))
export const reason = ${identifier}.catch(task, error => error.reason._tag === "A" ? ${identifier}.succeed(1) : error.reason._tag === "B" ? ${identifier}.succeed(2) : ${identifier}.fail(error))
export const external = ${identifier}.catch(task, error => state._tag === "Closed" ? ${identifier}.succeed(1) : ${identifier}.fail(error))
export const externalChain = state._tag === "Closed" ? 1 : state._tag === "Open" ? 2 : 3
type Failure = ${identifier}.Error<typeof task>
export const directFallback = ${identifier}.catchIf(task, error => error.reason._tag === "A", () => ${identifier}.succeed(1), error => ${identifier}.fail(error))
export const curriedFallback = task.pipe(${identifier}.catchIf((error: Failure) => error.reason._tag === "A", () => ${identifier}.succeed(1), error => ${identifier}.fail(error)))
export const directExternal = ${identifier}.catchIf(task, () => state._tag === "Closed", () => ${identifier}.succeed(1), error => ${identifier}.fail(error))
export const curriedExternal = task.pipe(${identifier}.catchIf((_error: Failure) => state._tag === "Closed", () => ${identifier}.succeed(1), error => ${identifier}.fail(error)))
`
    )

    const result = Bun.spawnSync([
      path.join(root, "node_modules/.bin/oxlint"),
      "--type-aware",
      "--config",
      configPath,
      "--disable-nested-config",
      "--format",
      "json",
      filePath
    ], { cwd: root })

    assert.deepEqual(
      [...parseReport(result, filePath)]
        .sort((a, b) => a.code.localeCompare(b.code) || a.labels[0].span.line - b.labels[0].span.line)
        .map(({ code, labels }) => [code, labels[0].span.line]),
      [
        ["anti-slop-effect(no-manual-effect-error-tag)", 7],
        ["anti-slop-effect(no-manual-effect-error-tag)", 11],
        ["anti-slop-effect(no-manual-effect-error-tag)", 12],
        ["anti-slop-effect(no-manual-tag-comparison)", 9],
        ["effecttsgo(catch-all-tag-dispatch-to-catch-tag)", 5],
        ["effecttsgo(catch-if-tag-to-catch-tag)", 6]
      ],
      `Unexpected native/custom catch-tag policy for ${identifier}: ${result.stdout.toString()}`
    )
  }
} finally {
  await rm(typedDirectory, { recursive: true, force: true })
}

console.log("Native and custom tag diagnostics have separate ownership for canonical and aliased imports.")
