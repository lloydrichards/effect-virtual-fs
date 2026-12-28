import { expect, test } from "bun:test"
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

  const parse = (number_of_files, diagnostics, exitCode = 0) =>
    findings({ exitCode, stdout: JSON.stringify({ number_of_files, diagnostics }) }, files, ["test/rule"])

  expect(parse(1, [])).toEqual([])
  expect(() => parse(0, [])).toThrow()
  expect(() => parse(1, [], 1)).toThrow()
  expect(() => parse(1, [], 2)).toThrow()
  expect(() => parse(1, [{}], 1)).toThrow()
})

test("the full inventory reports zero counts alongside findings and rejects unknown filters", () => {
  const run = (...args) => Bun.spawnSync(["bun", "tools/checks/lint-audit.mjs", "--json", ...args])
  const result = run("--area", "nfs")
  expect(result.exitCode).toBe(0)
  const report = JSON.parse(result.stdout.toString())
  expect(report.files).toBeGreaterThan(0)
  expect(report.counts["anti-slop/no-widen-then-assert"].nfs).toBe(0)
  expect(report.total).toBe(report.findings.length)
  expect(run("--rule", "missing").exitCode).toBe(1)
  expect(run("--area", "missing").exitCode).toBe(1)
})
