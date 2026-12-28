import { expect, test } from "bun:test"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { root } from "../../checks/repository.mjs"
import { parseDiff } from "../anti-slop/modes/changed.ts"
import { rollout } from "../ratchet.ts"

test("native checks promote by area and only wrapped rules receive changed mode", () => {
  const native = "typescript/no-explicit-any"
  const custom = "anti-slop/no-chained-type-assertions"
  const entries = { [native]: ["core"], [custom]: ["core-test"] }
  const result = rollout(entries)
  expect(result.rules).toEqual({ [custom]: ["error", { mode: "changed" }] })
  expect(result.overrides[0].files).toContain("packages/core/src/**")
  expect(result.overrides[1].files).toContain("packages/core/test/**")
  expect(rollout({ [custom]: "all" }).rules[custom]).toBe("error")
  expect(() => rollout({ [custom]: ["missing"] })).toThrow("Unknown lint area")
})

test("root and workspace config promotions never cover nested sources", () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "vfs-native-"))

  try {
    const paths = ["fixture.ts", "packages/core/config.ts", "packages/core/src/file.ts", "packages/node/src/file.ts"]

    const rules = rollout({
      "typescript/no-explicit-any": ["root", "core-tools", "node"]
    })

    writeFileSync(
      path.join(cwd, "config.json"),
      JSON.stringify({
        plugins: ["typescript"],
        categories: { correctness: "off" },
        ...rules
      })
    )

    for (const name of paths) {
      const file = path.join(cwd, name)
      mkdirSync(path.dirname(file), { recursive: true })
      writeFileSync(file, "export const value: any = 0")
    }

    const result = Bun.spawnSync([
      path.join(root, "node_modules/.bin/oxlint"),
      "--disable-nested-config",
      "-c",
      "config.json",
      "--format=json",
      ...paths
    ], { cwd })

    expect(result.exitCode).toBe(1)
    const { diagnostics } = JSON.parse(result.stdout.toString())

    expect(diagnostics.map(({ filename }) => filename).sort()).toEqual([paths[0], paths[1], paths[3]])
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test("deletions cover both neighbors and added text cannot replace a quoted file header", () => {
  const files = parseDiff("diff --git a/a b/a\n+++ \"b/name\\tfile.ts\"\n@@ -2,2 +1,0 @@\n+++ b/other\n@@ -6 +5 @@")
  expect([...files.entries()]).toEqual([["name\tfile.ts", new Set([1, 2, 5])]])
})

test("stacked lint includes committed, pending and new files and keeps clean areas fully enforced", () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "vfs-ratchet-"))
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim()
  const put = (file, text) => writeFileSync(path.join(cwd, file), text)
  const rule = "anti-slop/no-chained-type-assertions"
  const error = "const v = item as unknown as Result\n"

  const lint = (base, mode = "") => {
    const result = Bun.spawnSync([
      path.join(root, "node_modules/.bin/oxlint"),
      "--disable-nested-config",
      "-c",
      "config.json",
      "--format=json",
      "packages"
    ], {
      cwd,
      env: { ...process.env, ANTI_SLOP_BASE: base, ANTI_SLOP_MODE: mode }
    })

    expect(result.exitCode).toBe(1)

    return JSON.parse(result.stdout.toString()).diagnostics.map(({ filename }) => path.basename(filename)).sort((
      a,
      b
    ) => a.localeCompare(b))
  }

  try {
    git("init", "--quiet")
    put(
      "config.json",
      JSON.stringify({
        jsPlugins: [{ name: "anti-slop", specifier: path.join(root, "tools/oxlint/anti-slop/index.ts") }],
        categories: { correctness: "off" },
        ...rollout({ [rule]: ["core"] })
      })
    )

    for (const name of ["core", "memory"]) mkdirSync(path.join(cwd, "packages", name, "src"), { recursive: true })
    put("packages/core/src/clean.ts", error)
    put("packages/memory/src/prior.ts", error)
    put("packages/memory/src/multi.ts", "const v = (item as unknown as\n  Result)\n")
    git("add", ".")

    const commit = () =>
      git(
        "-c",
        "user.name=Fixture",
        "-c",
        "user.email=fixture@example.org",
        "-c",
        "commit.gpgsign=false",
        "commit",
        "-qm",
        "fixture"
      )

    commit()
    const base = git("rev-parse", "HEAD")
    put("packages/memory/src/committed.ts", error)
    git("add", ".")
    commit()
    put("packages/memory/src/staged.ts", error)
    git("add", ".")
    put("packages/memory/src/multi.ts", "const v = (item as unknown as\n  Other)\n")
    put("packages/memory/src/new.ts", error)
    const expected = ["clean.ts", "committed.ts", "multi.ts", "new.ts", "staged.ts"]
    expect(lint(base)).toEqual(expected)
    expect(lint("HEAD")).toEqual(expected.filter((name) => name !== "committed.ts"))
    expect(lint(base, "all")).toContain("prior.ts")
    expect(lint("unavailable")).toContain("prior.ts")
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
