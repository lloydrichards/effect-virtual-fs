import { strict as assert } from "node:assert"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

import policy from "../../../oxlint.config.ts"

import { policies } from "../../checks/repository.mjs"
import { lintRootFixtures, parseReport } from "./root-fixtures.mjs"
import { checkSuppressionIntegration } from "./suppressions.mjs"

const root = path.resolve(import.meta.dirname, "../../..")

export async function checkCustomLintIntegration() {
  const scopeSource = `import * as Internal from "./internal/model.js"
import { Effect } from "effect"

export default Internal.read

export const execute = Effect.fnUntraced(function*() {
  yield* Effect.void
})

export const payload = { _tag: "Missing", reason: "example" }

export const first = (items: ReadonlyArray<string>) => items[0]!
`

  const publicFile = "packages/core/src/scope.ts"

  const internalFile = "packages/core/src/internal/scope.ts"

  const testFile = "packages/core/test/scope.test.ts"

  const applicationFile = "apps/demo-alchemy/src/scope.ts"

  const scopeFiles = [publicFile, internalFile, testFile, applicationFile].sort()

  const scope = await lintRootFixtures(Object.fromEntries(scopeFiles.map((filename) => [filename, scopeSource])))

  assert.deepEqual(scope.participants, scopeFiles)

  assert.deepEqual(
    scope.diagnostics.filter(({ code }) => code === "typescript(no-non-null-assertion)")
      .map(({ filename, severity }) => `${filename} ${severity}`).sort(),
    scopeFiles.map((filename) => `${filename} error`),
    "Non-null assertions must fail in public and internal source, tests and applications"
  )

  const productionFiles = Object.entries(policies).flatMap(([directory, policy]) => {
    if (policy.kind !== "application" && policy.kind !== "library") return []

    const source = directory === "apps/docs" ? "apps/docs/app/fixture.tsx" : directory + "/src/fixture.ts"

    if (policy.kind === "library") return [source]

    const entry = directory === "apps/demo-alchemy" ? "alchemy.run.ts" : "fixture.ts"

    return [source, directory + "/" + entry, directory + "/scripts/nested/fixture.ts"]
  })

  const unsafeFiles = [
    ...productionFiles,
    internalFile,
    testFile,
    "packages/nfs/benchmarks/fixture.ts",
    "apps/docs/scripts/fixture.ts",
    "packages/node/test/fixture.test.ts",
    "packages/node/mounted/probe.mjs",
    "packages/effect-preview/scripts/fixture.mjs",
    "tools/checks/fixture.mjs",
    "scripts/capacity/fixture.mjs"
  ].sort()

  const unsafeSource = `const data = JSON.parse("{}")
data()
decodeURI(data)
void data.id

export const get = () => data
`

  const unsafe = await lintRootFixtures(Object.fromEntries(
    unsafeFiles.map((filename) => [filename, unsafeSource])
  ))

  assert.deepEqual(unsafe.participants, unsafeFiles)

  for (const kind of ["assignment", "argument", "call", "member-access", "return"]) {
    const code = `typescript(no-unsafe-${kind})`

    assert.deepEqual(
      unsafe.diagnostics.filter(({ code: found }) => found === code)
        .map(({ filename, severity }) => `${filename} ${severity}`).sort(),
      unsafeFiles.map((filename) => `${filename} error`),
      `${code} must fail across source, tests, benchmarks and tooling`
    )
  }

  const productionSource = `import { Effect } from "effect"
import * as Child from "effect/process/ChildProcess"

new Promise(resolve => start(resolve))

Child.make("mount")

Effect.acquireRelease(Effect.succeed(open()), close)

export const status = ok ? a : busy ? b : waiting ? c : d
`

  const production = await lintRootFixtures(Object.fromEntries(
    productionFiles.map((file) => [file, productionSource])
  ))

  assert.deepEqual(production.participants, [...productionFiles].sort())

  for (
    const code of [
      "eslint(no-promise-executor-return)",
      "effect(requireForceKillAfter)",
      "effect(noEagerAcquire)",
      "anti-slop(max-ternary-depth)"
    ]
  ) {
    assert.deepEqual(
      production.diagnostics.filter((item) => item.code === code)
        .map(({ filename, severity }) => `${filename} ${severity}`).sort(),
      productionFiles.map((file) => `${file} error`).sort(),
      `${code} must fail in library source, application source, app entry points and scripts`
    )
  }

  const aliasRule = "anti-slop(require-public-internal-alias-type)"

  const signatureRule = "anti-slop(require-public-effect-fn-signature)"

  const constructionRule = "anti-slop-effect(no-manual-tagged-construction)"

  const scopeRules = new Set([aliasRule, signatureRule, constructionRule])

  assert.deepEqual(
    scope.diagnostics.filter(({ code }) => code !== undefined && scopeRules.has(code)).map(({ code, filename }) =>
      `${filename} ${code}`
    )
      .sort(),
    [
      `${publicFile} ${aliasRule}`,
      `${publicFile} ${signatureRule}`,
      `${publicFile} ${constructionRule}`,
      `${internalFile} ${constructionRule}`,
      `${applicationFile} ${constructionRule}`
    ].sort(),
    "Public contracts apply only to the public library file and tag construction excludes the test file"
  )

  const shapeFile = "packages/core/src/geometry.ts"
  const validFile = "packages/core/src/describe.ts"
  const invalidFile = "packages/core/src/read.ts"

  const typed = await lintRootFixtures({
    [shapeFile]: "export interface Shape { readonly area: number }\n",
    [validFile]: `import type { Shape as Geometry } from "./geometry.js"

export const describe = (figure: Geometry, value: string | number, withArea: boolean) => ({
  label: typeof value === "string" ? value : String(value),
  ...(withArea ? { area: figure.area } : {})
})
`,
    [invalidFile]: `declare const write: () => Promise<void>

declare const onClose: (callback: () => void) => void

onClose(write)

export function mode(kind: "file" | "directory") {
  switch (kind) {
    case "file": return 1
    default: return 0
  }
}
`
  })

  assert.deepEqual(typed.participants, [shapeFile, validFile, invalidFile].sort())
  assert.deepEqual(
    typed.diagnostics.map(({ filename, code }) => `${filename} ${code}`).sort(),
    [
      `${invalidFile} typescript(no-misused-promises)`,
      `${invalidFile} typescript(switch-exhaustiveness-check)`
    ]
  )

  const directory = await mkdtemp(path.join(tmpdir(), "vfs-custom-lint-integration-"))

  try {
    const configPath = path.join(directory, "oxlint.json")

    const args = [
      path.join(root, "node_modules/.bin/oxlint"),
      "--config",
      configPath,
      "--disable-nested-config",
      "--format",
      "json"
    ]

    /**
     * @param {string[]} paths
     * @param {string[]} [flags]
     */
    const lint = (paths, flags = []) => {
      const result = Bun.spawnSync([...args, ...flags, ...paths], { cwd: directory })

      assert(result.exitCode === 0 || result.exitCode === 1, result.stderr.toString())

      const { diagnostics, number_of_files } = parseReport(result.stdout.toString())

      assert.equal(number_of_files, paths.length)

      assert.equal(result.exitCode, diagnostics.length === 0 ? 0 : 1, result.stderr.toString())

      return diagnostics.map(({ code }) => {
        assert(code, "Expected a rule code for every custom lint diagnostic")

        return code
      }).sort()
    }

    /** @param {import("oxlint").OxlintConfig["rules"]} rules */
    const writeConfig = (rules) =>
      writeFile(
        configPath,
        JSON.stringify({
          jsPlugins: policy.jsPlugins.map((plugin) => ({ ...plugin, specifier: path.resolve(root, plugin.specifier) })),
          categories: { correctness: "off" },
          rules
        })
      )

    await writeConfig(
      Object.fromEntries(Object.entries(policy.rules).filter(([rule]) => rule.startsWith("anti-slop-effect/")))
    )
    await writeFile(
      path.join(directory, "tags.ts"),
      `import { Effect } from "effect"

export const recovered = Effect.catch(task, (error) => error.reason._tag === "Missing" ? fallback : failed)

export const missing = value._tag === "Missing"
`
    )
    assert.deepEqual(
      lint(["tags.ts"]),
      ["anti-slop-effect(no-manual-effect-error-tag)", "anti-slop-effect(no-manual-tag-comparison)"],
      "The caught reason gets the handler diagnostic and the standalone comparison gets the general diagnostic"
    )

    await writeConfig({ "anti-slop/require-readable-spacing": "error" })

    const spacing = [
      {
        file: "comment.ts",
        before: `const first = 1 // Trailing comment
/** Describes the second declaration. */
const second = 2
`,
        after: `const first = 1 // Trailing comment

/** Describes the second declaration. */
const second = 2
`
      },
      {
        file: "same-line.ts",
        before: "const first = 1; const second = 2;\n",
        after: "const first = 1;\n\n const second = 2;\n"
      },
      {
        file: "overload.ts",
        before: `export function read(value: string): string
export function read(value: number): number
export function read(value: string | number) {
  return value
}
export const result = read(1)
`,
        after: `export function read(value: string): string
export function read(value: number): number
export function read(value: string | number) {
  return value
}

export const result = read(1)
`
      }
    ]

    await Promise.all(spacing.map(({ file, before }) => writeFile(path.join(directory, file), before)))

    const spacingFiles = spacing.map(({ file }) => file)

    assert.deepEqual(lint(spacingFiles), spacingFiles.map(() => "anti-slop(require-readable-spacing)"))

    for (const attempt of [1, 2]) {
      assert.deepEqual(lint(spacingFiles, ["--fix"]), [])

      for (const { file, after } of spacing) {
        assert.equal(await readFile(path.join(directory, file), "utf8"), after, `${file} after spacing fix ${attempt}`)
      }
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }

  await checkSuppressionIntegration()

  console.log("Custom lint integration passed: root scope, combined tag diagnostics, and spacing fixes.")
}
