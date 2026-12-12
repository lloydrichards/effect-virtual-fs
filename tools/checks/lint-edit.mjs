import { existsSync } from "node:fs"
import path from "node:path"
import { root } from "./repository.mjs"

const { cwd, tool_input } = await Bun.stdin.json()

const files = new Set()

for (const match of tool_input.command.matchAll(/^\*\*\* (?:Add File|Update File|Move to): (.+)$/gm)) {
  const file = path.resolve(cwd, match[1])
  const relative = path.relative(root, file)

  if (path.isAbsolute(relative) || relative.startsWith(`..${path.sep}`)) continue

  if (/\.[cm]?[jt]sx?$/i.test(relative) && existsSync(file)) files.add(relative)
}

if (files.size > 0) {
  const lint = Bun.spawnSync([
    process.execPath,
    "run",
    "oxlint",
    "--type-aware",
    "--disable-nested-config",
    "--no-error-on-unmatched-pattern",
    "--",
    ...files
  ], { cwd: root })

  if (!lint.success) {
    process.stderr.write(lint.stdout)
    process.stderr.write(lint.stderr)
    process.exit(2)
  }
}
