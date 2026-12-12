import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { discoverWorkspaces, publicEntries, root } from "./repository.mjs"

const fallow = path.join(root, "node_modules/.bin/fallow")

const libraries = (await discoverWorkspaces()).filter(({ policy }) => policy.kind === "library")

const cache = path.join(root, ".cache")

await mkdir(cache, { recursive: true })

const directory = await mkdtemp(path.join(cache, "fallow-exports-"))

const config = path.join(directory, ".fallowrc.json")

try {
  // A build entry can be private. Only the manifest's public surface is exempt
  // from the export check, including names re-exported by its entrypoints.
  await writeFile(
    config,
    JSON.stringify({
      extends: path.relative(directory, path.join(root, ".fallowrc.json")),
      includeEntryExports: true,
      ignoreExports: libraries.flatMap(publicEntries).map(({ source }) => ({ file: source, exports: ["*"] }))
    })
  )

  for (const workspace of libraries) {
    const child = Bun.spawnSync([
      fallow,
      "dead-code",
      "--config",
      config,
      "--production",
      "--unused-files",
      "--unused-exports",
      "--unused-types",
      path.join(workspace.directory, "src")
    ], { cwd: root, stdout: "inherit", stderr: "inherit" })

    if (child.exitCode !== 0) process.exitCode = Math.max(Number(process.exitCode ?? 0), child.exitCode)
  }
} finally {
  await rm(directory, { recursive: true, force: true })
}
