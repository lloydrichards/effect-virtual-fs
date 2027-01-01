/// <reference types="bun" />
import * as Schema from "effect/Schema"
import { strict as assert } from "node:assert"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "../../..")

export const diagnosticFields = {
  filename: Schema.String,
  severity: Schema.String,
  message: Schema.String
}

const isReport = Schema.is(Schema.Struct({
  number_of_files: Schema.Int,
  diagnostics: Schema.Array(Schema.Struct({
    ...diagnosticFields,
    // Oxlint omits the rule code for unused suppression directives.
    code: Schema.optionalKey(Schema.String)
  }))
}))

/** @param {string} stdout */
export function parseReport(stdout) {
  /** @type {unknown} */
  const report = JSON.parse(stdout)

  assert(isReport(report), `Malformed Oxlint report: ${stdout}`)

  for (const { code, filename, message } of report.diagnostics) {
    const valid = code === undefined
      ? /^Unused oxlint-disable directive \(no problems were reported(?: from .+)?\)\.$/.test(message)
      : code.trim().length > 0

    assert(valid, `Missing Oxlint rule code in ${filename}: ${message}`)
  }

  return report
}

/**
 * Lint repository-relative fixture paths with the root TypeScript config.
 * @param {Record<string, string>} files
 */
export async function lintRootFixtures(files) {
  const directory = await mkdtemp(path.join(tmpdir(), "vfs-root-lint-"))

  try {
    const config = path.join(directory, "oxlint.config.ts")

    await writeFile(
      config,
      `import path from "node:path"
import policy from ${JSON.stringify(path.join(root, "oxlint.config.ts"))}
export default {
  ...policy,
  jsPlugins: policy.jsPlugins.map(plugin => ({
    ...plugin,
    specifier: path.resolve(${JSON.stringify(root)}, plugin.specifier)
  }))
}
`
    )
    await symlink(path.join(root, "node_modules"), path.join(directory, "node_modules"))

    for (const [filename, source] of Object.entries(files)) {
      const target = path.join(directory, filename)

      await mkdir(path.dirname(target), { recursive: true })
      await writeFile(target, source)
    }

    const args = [path.join(root, "node_modules/.bin/oxlint"), "--config", config, "--disable-nested-config"]
    const paths = Object.keys(files)
    const participation = Bun.spawnSync([...args, "--debug", "files", ...paths], { cwd: directory })

    assert.equal(participation.exitCode, 0, participation.stderr.toString())

    const report = Bun.spawnSync([...args, "--format", "json", ...paths], { cwd: directory })

    assert(report.exitCode === 0 || report.exitCode === 1, report.stderr.toString())

    const participants = participation.stdout.toString().trim().split("\n").filter(Boolean).sort()
    const { diagnostics, number_of_files } = parseReport(report.stdout.toString())

    assert.equal(number_of_files, participants.length)
    assert.equal(report.exitCode, diagnostics.length === 0 ? 0 : 1, report.stderr.toString())

    return { participants, diagnostics }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
