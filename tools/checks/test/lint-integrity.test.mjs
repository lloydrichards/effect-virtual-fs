/// <reference types="bun" />
import { expect, test } from "bun:test"
import { regressions } from "../lint-integrity.mjs"

const config = (body) => "export default defineConfig({" + body + "})"

const compare = (before, after) => regressions("oxlint.config.ts", config(before), config(after))

/**
 * @param {string} file
 * @param {object} before
 * @param {object} after
 */
const json = (file, before, after) => regressions(file, JSON.stringify(before), JSON.stringify(after))

test("added rules and removed exceptions are allowed while weakened settings require review", () => {
  const rules = "rules: {\"a/b\": [\"error\", {limit:1}]}"
  expect(compare(rules, rules.replace("1", "2"))).toHaveLength(1)
  expect(compare(rules, rules.replace("error", "warn"))).toHaveLength(2)
  expect(compare("", rules)).toEqual([])
  expect(compare("ignorePatterns:[\"dist/**\"]", "")).toEqual([])
  expect(compare("", "ignorePatterns:[\"src/**\"]")).toHaveLength(1)
  expect(compare("jsPlugins:[{name:\"a\",specifier:\"./plugin.ts\"}]", "")).toHaveLength(1)
  expect(compare("extends:[strict], rules:{...ratchet.rules}", "")).toHaveLength(2)
  expect(compare("options:{denyWarnings:true}", "options:{denyWarnings:false}")).toHaveLength(1)
  const scope = "overrides:[{files:[\"a.ts\"],rules:{\"a/b\":\"off\"}}]"
  expect(compare(scope, scope.replace("a.ts", "*.ts"))).toHaveLength(1)
})

test("override exclusions stay scoped to their files and rules", () => {
  const override = (rule, exclusions) =>
    `{files:["src/**"],excludeFiles:${JSON.stringify(exclusions)},rules:{"${rule}":"error"}}`

  const before = `overrides:[${override("a/b", ["src/legacy.ts"])},${override("a/c", [])}]`
  const after = before.replace("excludeFiles:[]", "excludeFiles:[\"src/legacy.ts\"]")

  expect(compare(before, after)).toHaveLength(1)
  expect(compare(after, before)).toEqual([])
  expect(compare(before, before.replace("legacy.ts", "**"))).toHaveLength(1)
  expect(compare(before, before)).toEqual([])
})

test("exclusions narrow a disabling override, including one with mixed severities", () => {
  /**
   * @param {Record<string, string>} rules
   * @param {...string[]} groups
   */
  const override = (rules, ...groups) => {
    const entries = groups.map((exclusions) => ({
      files: ["apps/**"],
      excludeFiles: exclusions,
      rules
    }))

    return "overrides:" + JSON.stringify(entries)
  }

  const disabled = { "a/b": "off" }
  const protectedArea = ["apps/demo-alchemy/**"]
  const narrowed = override(disabled, protectedArea)
  const broad = override(disabled, [])
  expect(compare(narrowed, broad)).toHaveLength(1)
  expect(compare(broad, narrowed)).toEqual([])
  expect(compare(narrowed, "")).toEqual([])

  const duplicate = override(disabled, protectedArea, [])
  expect(compare(narrowed, duplicate)).toHaveLength(1)
  expect(compare(duplicate, narrowed)).toEqual([])
  const overlapping = override(disabled, protectedArea, ["apps/demo-alchemy/*.ts"])
  expect(compare(overlapping, duplicate)).toHaveLength(1)
  expect(compare(duplicate, overlapping)).toEqual([])
  expect(compare(overlapping, narrowed)).toEqual([])
  const mixed = { ...disabled, "a/c": "error" }
  const partial = override(mixed, ["apps/docs/**"])
  const full = override(mixed, [])
  expect(compare(partial, full)).toHaveLength(1)
  expect(compare(full, partial)).toHaveLength(1)
})

test("area promotion is monotonic, including a move from the literal config into full coverage", () => {
  /**
   * @param {"audit" | "all" | string[]} before
   * @param {"audit" | "all" | string[]} after
   */
  const check = (before, after) => json("tools/oxlint/coverage.json", { r: before }, { r: after })
  expect(check("audit", [])).toEqual([])
  expect(check(["core"], ["memory", "core"])).toEqual([])
  expect(check(["core"], "all")).toEqual([])
  expect(check(["core"], ["memory"])).toHaveLength(1)
  expect(check("all", ["core"])).toHaveLength(1)
  expect(check([], "audit")).toHaveLength(1)
  const before = config("rules:{\"a/b\":\"error\"}")
  const after = config("rules:{...ratchet.rules}")
  expect(regressions("oxlint.config.ts", before, after, { "a/b": "all" })).toEqual([])
  expect(regressions("oxlint.config.ts", before, after, { "a/b": ["core"] })).toHaveLength(1)
})

test("compiler policy, project inputs and validation commands retain their owners", () => {
  const shared = "packages/config-typescript/base.json"

  /** @param {"error" | "off"} value */
  const config = (value) => ({
    compilerOptions: { plugins: [{ name: "@effect/language-service", diagnosticSeverity: { lazyEffect: value } }] }
  })

  expect(json(shared, config("error"), config("off"))).toHaveLength(2)
  expect(json("tsconfig.json", { include: ["src", "test"] }, { include: ["src"] })).toHaveLength(1)
  expect(json("tsconfig.json", { compilerOptions: { strict: true } }, { compilerOptions: { strict: false } }))
    .toHaveLength(2)
  const javascript = { compilerOptions: { allowJs: true, checkJs: true } }
  expect(json("packages/node/tsconfig.json", javascript, { compilerOptions: { allowJs: true } })).toHaveLength(1)
  expect(json("packages/node/tsconfig.json", javascript, { compilerOptions: {} })).toHaveLength(2)
  expect(json("package.json", { scripts: { check: "a && b" } }, { scripts: { check: "a" } })).toHaveLength(1)
  expect(regressions("tools/checks/validate.mjs", "const steps=[{command:[\"bun\",\"run\",\"lint\"]}]", ""))
    .toHaveLength(1)
})

test("tracked compiler flags must be booleans on both sides of a comparison", () => {
  for (const key of ["strict", "checkJs", "skipLibCheck", "noCheck"]) {
    const valid = { compilerOptions: { [key]: true } }
    const invalid = { compilerOptions: { [key]: "false" } }
    const file = "packages/node/tsconfig.json"
    expect(() => json(file, valid, invalid)).toThrow(file + " (head): Expected a boolean for " + key)
    expect(() => json(file, invalid, valid)).toThrow(file + " (base): Expected a boolean for " + key)
  }
})

test("only newly unexplained suppressions fail and fixture strings are inert", () => {
  /** @param {string} text */
  const check = (text, before = "") => regressions("example.ts", before, text)
  const disable = "// oxlint-disable-next-line typescript/no-explicit-any\n"
  const source = disable + "const x: any = 1"
  expect(check(source)).toHaveLength(1)
  expect(check("const x=1 // eslint-disable-line no-unused-vars")).toHaveLength(1)
  expect(check("/* eslint-disable */")).toHaveLength(1)
  expect(check("// @effect-diagnostics-next-line lazyEffect:off\nfoo()")).toHaveLength(1)
  expect(check("// @ts-ignore\nfoo()")).toHaveLength(1)
  expect(check("/// @ts-ignore\nfoo()")).toHaveLength(1)
  expect(check("/// @ts-nocheck\nfoo()")).toHaveLength(1)
  expect(check("/** @ts-nocheck */\nfoo()")).toEqual([])
  expect(check("/* @ts-nocheck */\nfoo()")).toEqual([])
  expect(check("foo()\n// @ts-nocheck\nbar()")).toEqual([])
  expect(check("/** @ts-ignore */\nfoo()")).toHaveLength(1)
  expect(check("/* prior note\n * @ts-expect-error */\nfoo()")).toHaveLength(1)
  expect(check("/** @ts-expect-error invalid input */\nfoo()")).toEqual([])
  expect(check("/**\n * @ts-ignore is forbidden here.\n */\nfoo()")).toEqual([])
  expect(check("// @ts-expect-error invalid input\nfoo()")).toEqual([])
  expect(check("const literal = '// eslint-disable'")).toEqual([])
  expect(check("// oxlint-disable-next-line rule -- adapter requires a callback\ncall()")).toEqual([])
  expect(check("\n" + source, source)).toEqual([])
  expect(check(source.replace("1", "2"), source)).toHaveLength(1)
})
