/// <reference types="bun" />

import * as Schema from "effect/Schema"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { parseArgs } from "node:util"
import config from "../../oxlint.config.ts"
import coverage from "../oxlint/coverage.json" with { type: "json" }
import { lintAreas, root } from "./repository.mjs"

const matchers = Object.entries(lintAreas).map(([area, patterns]) => ({
  area,
  patterns: patterns.map((pattern) => new Bun.Glob(pattern))
}))

/** @param {string} file */
export function owner(file) {
  const matches = matchers.filter(({ patterns }) => patterns.some((pattern) => pattern.match(file)))

  if (matches.length !== 1) throw new Error("Expected one lint area for " + file)

  return matches[0].area
}

const isReport = Schema.is(Schema.Struct({
  number_of_files: Schema.Int,
  diagnostics: Schema.Array(Schema.Unknown)
}))

const isDiagnostic = Schema.is(Schema.Struct({
  filename: Schema.String,
  code: Schema.String,
  message: Schema.String,
  labels: Schema.NonEmptyArray(Schema.Struct({ span: Schema.Struct({ line: Schema.Int, column: Schema.Int }) }))
}))

/**
 * @param {{stdout: string | Buffer, exitCode: number | null}} result
 * @param {ReadonlyMap<string, string>} files
 * @param {ReadonlyArray<string>} rules
 */
export function findings(result, files, rules) {
  /** @type {unknown} */
  const report = JSON.parse(result.stdout.toString())

  if (
    !files.size || !isReport(report) || report.number_of_files !== files.size ||
    result.exitCode !== (report.diagnostics.length ? 1 : 0)
  ) throw new Error("Incomplete Oxlint report")

  return report.diagnostics.map((diagnostic) => {
    if (!isDiagnostic(diagnostic)) throw new Error("Unexpected Oxlint diagnostic " + JSON.stringify(diagnostic))

    const { filename, code, message, labels } = diagnostic
    const area = files.get(filename)
    const rule = code.replace(/^([^()]+)\(([^()]+)\)$/, "$1/$2")
    const span = labels[0].span

    if (area === undefined || !rules.includes(rule)) {
      throw new Error("Unexpected Oxlint diagnostic " + JSON.stringify({ filename, code, message }))
    }

    return { rule, filename, area, line: span.line, column: span.column, message }
  })
}

/**
 * @param {ReadonlyMap<string, string>} files
 * @param {ReadonlyArray<string>} rules
 */
async function scan(files, rules) {
  const directory = await mkdtemp(path.join(tmpdir(), "vfs-audit-"))

  try {
    const file = path.join(directory, "oxlint.json")
    await writeFile(
      file,
      JSON.stringify({
        plugins: config.plugins,
        jsPlugins: config.jsPlugins.map((plugin) => ({ ...plugin, specifier: path.resolve(root, plugin.specifier) })),
        categories: { correctness: "off" },
        rules: Object.fromEntries(rules.map((id) => [id, "error"]))
      })
    )

    const result = Bun.spawnSync([
      path.join(root, "node_modules/.bin/oxlint"),
      "--disable-nested-config",
      "--type-aware",
      "--threads=1",
      "--no-ignore",
      "-c",
      file,
      "--format=json",
      "--",
      ...files.keys()
    ], {
      cwd: root,
      stderr: "inherit",
      env: { ...process.env, ANTI_SLOP_MODE: "all" }
    })

    return findings(result, files, rules)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  const { values: { rule, area, json, list } } = parseArgs({
    options: {
      rule: { type: "string" },
      area: { type: "string" },
      json: { type: "boolean" },
      list: { type: "boolean" }
    }
  })

  if (rule !== undefined && !Object.hasOwn(coverage, rule)) throw new Error("Unknown ratchet rule " + rule)

  if (area !== undefined && !Object.hasOwn(lintAreas, area)) throw new Error("Unknown lint area " + area)
  const rules = rule ? [rule] : Object.keys(coverage)
  const ignored = config.ignorePatterns.map((pattern) => new Bun.Glob(pattern))
  const result = Bun.spawnSync(["git", "ls-files", "-co", "--exclude-standard", "-z"], { cwd: root })

  if (!result.success) throw new Error(result.stderr.toString())
  /** @type {Map<string, string>} */
  const files = new Map()

  for (const file of result.stdout.toString().split("\0")) {
    if (!/\.[cm]?[jt]sx?$/i.test(file) || ignored.some((glob) => glob.match(file)) || !await Bun.file(file).exists()) {
      continue
    }

    const name = owner(file)

    if (!area || area === name) files.set(file, name)
  }

  if (!files.size) throw new Error("No files to audit")
  const areas = [...new Set(files.values())].sort((a, b) => a.localeCompare(b))
  const counts = Object.fromEntries(rules.map((id) => [id, Object.fromEntries(areas.map((name) => [name, 0]))]))
  const rows = await scan(files, rules)

  for (const row of rows) counts[row.rule][row.area]++

  if (json) {
    console.log(JSON.stringify({ files: files.size, total: rows.length, counts, findings: rows }))
  } else {
    console.log(files.size + " files, " + rules.length + " rules, " + rows.length + " findings")

    for (const id of rules) {
      console.log(
        id,
        areas.filter((name) => counts[id][name]).map((name) => name + "=" + counts[id][name]).join(" ") || "0"
      )
    }

    if (list) {
      for (const row of rows) console.log(row.filename + ":" + row.line + ":" + row.column, row.rule, row.message)
    }
  }
}
