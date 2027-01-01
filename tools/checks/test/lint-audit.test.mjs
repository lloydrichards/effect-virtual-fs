import { expect, test } from "bun:test"
import * as Schema from "effect/Schema"
import { strict as assert } from "node:assert"
import { findings, owner } from "../lint-audit.mjs"

test("workspace ownership distinguishes source, tests, benchmarks and generator scripts", () => {
  expect(owner("apps/docs/app/a.tsx")).toBe("docs")
  expect(owner("packages/nfs/test/support/socket.ts")).toBe("nfs-test")
  expect(owner("packages/node/mounted/cleanup.ts")).toBe("node-test")
  expect(owner("packages/nfs/benchmarks/xdr.ts")).toBe("nfs-bench")
  expect(owner("packages/effect-preview/scripts/sync.mjs")).toBe("effect-preview-tools")
  expect(() => owner("packages/unknown/src/error.ts")).toThrow()
})

test("invalid and partial reports cannot promote a rule", () => {
  const files = new Map([["one.ts", "core"]])

  /**
   * @param {number} number_of_files
   * @param {unknown[]} diagnostics
   */
  const parse = (number_of_files, diagnostics, exitCode = 0) =>
    findings({ exitCode, stdout: JSON.stringify({ number_of_files, diagnostics }) }, files, ["test/rule"])

  expect(parse(1, [])).toEqual([])
  expect(() => parse(0, [])).toThrow()
  expect(() => parse(1, [], 1)).toThrow()
  expect(() => parse(1, [], 2)).toThrow()
  expect(() => parse(1, [{}], 1)).toThrow()

  const diagnostic = { filename: "one.ts", code: "test(rule)", message: "example" }
  const first = { span: { line: 1, column: 2 } }
  const second = { span: { line: 3, column: 4 } }
  expect(parse(1, [{ ...diagnostic, labels: [first, second] }], 1)).toEqual([
    { filename: "one.ts", rule: "test/rule", area: "core", line: 1, column: 2, message: "example" }
  ])
  const malformed = { span: { line: "3", column: 4 } }
  expect(() => parse(1, [{ ...diagnostic, labels: [first, malformed] }], 1)).toThrow("Unexpected Oxlint diagnostic")
})

test("the full inventory reports zero counts alongside findings and rejects unknown filters", () => {
  /** @param {...string} args */
  const run = (...args) => Bun.spawnSync(["bun", "tools/checks/lint-audit.mjs", "--json", ...args])
  const result = run("--area", "nfs")
  expect(result.exitCode).toBe(0)
  /** @type {unknown} */
  const report = JSON.parse(result.stdout.toString())

  const isReport = Schema.is(Schema.Struct({
    files: Schema.Int,
    counts: Schema.Struct({ "anti-slop/no-widen-then-assert": Schema.Struct({ nfs: Schema.Int }) }),
    total: Schema.Int,
    findings: Schema.Array(Schema.Unknown)
  }))

  assert(isReport(report), "Malformed lint inventory report")
  expect(report.files).toBeGreaterThan(0)
  expect(report.counts["anti-slop/no-widen-then-assert"].nfs).toBe(0)
  expect(report.total).toBe(report.findings.length)
  expect(run("--rule", "missing").exitCode).toBe(1)
  expect(run("--area", "missing").exitCode).toBe(1)
})
