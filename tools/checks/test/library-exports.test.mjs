import { expect, test } from "bun:test"
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { root } from "../repository.mjs"

test("protects published subpaths and reports unused private files, values and types", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "vfs-library-exports-"))
  const workspace = path.join(directory, "packages/memory")
  const source = path.join(workspace, "src")
  const runner = "tools/checks/library-exports.mjs"

  try {
    await mkdir(source, { recursive: true })
    await mkdir(path.join(directory, "tools/checks"), { recursive: true })
    await symlink(path.join(root, "node_modules"), path.join(directory, "node_modules"), "dir")

    for (const file of [runner, "tools/checks/repository.mjs", ".fallowrc.json"]) {
      await copyFile(path.join(root, file), path.join(directory, file))
    }

    await writeFile(path.join(directory, "package.json"), JSON.stringify({ workspaces: ["packages/*"] }))
    await writeFile(
      path.join(workspace, "package.json"),
      JSON.stringify({
        name: "@effect-vfs/memory",
        exports: { "./Api": { types: "./dist/Api.d.ts", import: "./dist/Api.js" } }
      })
    )
    await writeFile(path.join(source, "Api.ts"), "export { publicValue } from \"./internal.js\"")
    await writeFile(path.join(source, "internal.ts"), "export const publicValue = 1")

    const scan = () => Bun.spawnSync([process.execPath, runner], { cwd: directory })
    expect(scan().exitCode).toBe(0)

    await writeFile(path.join(source, "stranded.ts"), "export const value = 2")
    await writeFile(
      path.join(source, "internal.ts"),
      [
        "export const publicValue = 1",
        "export const unusedValue = 2",
        "export type UnusedType = number"
      ].join("\n")
    )
    const result = scan()
    expect(result.exitCode).toBe(1)
    const output = result.stdout.toString()

    for (const finding of ["stranded.ts", "unusedValue", "UnusedType"]) expect(output).toContain(finding)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
