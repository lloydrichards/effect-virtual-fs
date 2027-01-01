import { expect, test } from "bun:test"
import { isLock, isScan } from "../daily-review-inputs.mjs"
import { checkPatch, directDependencies, libraryFindings, select, updatesFor } from "../daily-review.mjs"

/** @import { Lock, Scan } from "../daily-review-inputs.mjs" */

test("checks a locked external version once across owners and skips workspace, alias and preview pins", () => {
  /** @satisfies {typeof Lock.Type} */
  const lock = {
    workspaces: {
      "": { devDependencies: { effect: "^4", "typescript-js": "npm:typescript@5.9.3" } },
      "packages/memory": {
        name: "@effect-vfs/memory",
        dependencies: { "@effect-vfs/core": "^0.13.0", preview: "1.0.0-beta" },
        peerDependencies: { effect: "~4.2.1" }
      }
    },
    packages: {
      effect: ["effect@4.2.1"],
      "@effect-vfs/core": ["@effect-vfs/core@workspace:packages/core"],
      preview: ["preview@1.0.0-beta"],
      "typescript-js": ["typescript@5.9.3"]
    }
  }

  expect(isLock(lock)).toBe(true)
  expect(directDependencies(lock)).toEqual([{ name: "effect", current: "4.2.1", owners: [".", "packages/memory"] }])
})

test("preserves partial registry failures and compares patch numbers numerically", async () => {
  const dependencies = ["a", "b", "c", "d"].map((name) => ({ name, current: "1.0.9" }))

  const scan = await updatesFor(dependencies, async ({ name }) => {
    if (name === "b") throw new Error("offline")

    return name === "a" ? "1.0.10" : name === "c" ? "1.0.8" : "1.0.9"
  })

  expect(scan).toEqual({
    checked: 3,
    unavailable: [{ name: "b", reason: "Error: offline" }],
    updates: [{ name: "a", current: "1.0.9", latest: "1.0.10" }]
  })
})

test("counts each library function once across Fallow thresholds and excludes tests", () => {
  const path = "packages/core/src/File.ts"
  const details = { path, name: "read", line: 12, col: 3, cognitive: 18, line_count: 42 }

  const findings = [
    { rule: "high-cyclomatic-complexity", details },
    { rule: "high-cognitive-complexity", details },
    { rule: "high-cognitive-complexity", details: { ...details, path: "packages/core/test/File.ts" } }
  ]

  expect(libraryFindings(findings, [{ directory: "packages/core" }])).toEqual([
    { path, name: "read", line: 12, cognitive: 18, lines: 42 }
  ])
})

test("selects one update and rotates manageable functions deterministically", () => {
  /** @satisfies {typeof Scan.Type} */
  const scan = {
    checked: 2,
    unavailable: [],
    updates: [
      { name: "other", current: "1.0.1", latest: "1.0.2" },
      { name: "effect", current: "4.2.1", latest: "4.2.2" }
    ],
    findings: [
      { path: "large", name: "walk", line: 5, lines: 101, cognitive: 100 },
      { path: "second", name: "write", line: 12, lines: 20, cognitive: 20 },
      { path: "first", name: "read", line: 3, lines: 100, cognitive: 21 }
    ]
  }

  expect(isScan(scan)).toBe(true)
  expect(select(scan, 0)).toMatchObject({ update: { name: "effect" }, review: { path: "first" } })
  expect(select(scan, 1)).toMatchObject({ review: { path: "second" } })
  expect(select({ ...scan, findings: [] }).review).toBeNull()
  expect(select({ ...scan, findings: null }).findingCount).toBeNull()
})

test("bounds a draft to a selected handwritten source file and one existing behavior test", () => {
  const target = "packages/core/src/internal/runtime.ts"
  const testEdit = "10\t0\tpackages/core/test/Caller.test.ts\n"
  const pair = testEdit + `2\t1\t${target}\n`
  expect(() => checkPatch(target, testEdit, "")).toThrow()
  expect(() => checkPatch(target, testEdit + `100\t10\t${target}`, "")).not.toThrow()
  expect(() => checkPatch(target, testEdit + `101\t10\t${target}`, "")).toThrow()
  expect(() => checkPatch(target, pair, "mode change")).toThrow()
  expect(() => checkPatch(target, `1\t0\t${target}`, "")).toThrow()
  expect(() => checkPatch(target, pair + "1\t1\tpackage.json", "")).toThrow()
  expect(() => checkPatch("packages/effect-preview/src/runtime.ts", testEdit, "")).toThrow()
  expect(() => checkPatch(target, pair.replace("packages/core/test", "packages/nfs/test"), "")).toThrow()
})
