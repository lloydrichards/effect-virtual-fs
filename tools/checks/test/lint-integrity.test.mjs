import { expect, test } from "bun:test"
import { regressions } from "../lint-integrity.mjs"

const config = (body) => "export default defineConfig({" + body + "})"

const compare = (before, after) => regressions("oxlint.config.ts", config(before), config(after))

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

test("area promotion is monotonic, including a move from the literal config into full coverage", () => {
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

  const config = (value) => ({
    compilerOptions: { plugins: [{ name: "@effect/language-service", diagnosticSeverity: { lazyEffect: value } }] }
  })

  expect(json(shared, config("error"), config("off"))).toHaveLength(2)
  expect(json("tsconfig.json", { include: ["src", "test"] }, { include: ["src"] })).toHaveLength(1)
  expect(json("tsconfig.json", { compilerOptions: { strict: true } }, { compilerOptions: { strict: false } }))
    .toHaveLength(2)
  expect(json("package.json", { scripts: { check: "a && b" } }, { scripts: { check: "a" } })).toHaveLength(1)
  expect(regressions("tools/checks/validate.mjs", "const steps=[{command:[\"bun\",\"run\",\"lint\"]}]", ""))
    .toHaveLength(1)
})

test("only newly unexplained suppressions fail and fixture strings are inert", () => {
  const check = (text, before = "") => regressions("example.ts", before, text)
  const disable = "// oxlint-disable-next-line typescript/no-explicit-any\n"
  const source = disable + "const x: any = 1"
  expect(check(source)).toHaveLength(1)
  expect(check("const x=1 // eslint-disable-line no-unused-vars")).toHaveLength(1)
  expect(check("/* eslint-disable */")).toHaveLength(1)
  expect(check("// @effect-diagnostics-next-line lazyEffect:off\nfoo()")).toHaveLength(1)
  expect(check("// @ts-ignore\nfoo()")).toHaveLength(1)
  expect(check("// @ts-expect-error invalid input\nfoo()")).toEqual([])
  expect(check("const literal = '// eslint-disable'")).toEqual([])
  expect(check("// oxlint-disable-next-line rule -- adapter requires a callback\ncall()")).toEqual([])
  expect(check("\n" + source, source)).toEqual([])
  expect(check(source.replace("1", "2"), source)).toHaveLength(1)
})
