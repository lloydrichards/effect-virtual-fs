import path from "node:path"
import { discoverWorkspaces, root } from "./repository.mjs"

const fallow = path.join(root, "node_modules/.bin/fallow")

// Public entrypoints have external consumers. Fallow discovers them from the
// manifest and checks the private modules reached through them.
for (const workspace of await discoverWorkspaces()) {
  if (workspace.policy.kind !== "library") continue

  const child = Bun.spawnSync([
    fallow,
    "dead-code",
    "--production",
    "--unused-files",
    "--unused-exports",
    "--unused-types",
    path.join(workspace.directory, "src")
  ], { cwd: root, stdout: "inherit", stderr: "inherit" })

  if (child.exitCode !== 0) process.exitCode = Math.max(Number(process.exitCode ?? 0), child.exitCode)
}
