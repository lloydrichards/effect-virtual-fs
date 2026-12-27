import { $ } from "bun"
import { discoverWorkspaces, policies, root } from "./repository.mjs"

const stable = /^\d+\.\d+\.\d+$/

export function directDependencies(lock) {
  const dependencies = new Map()

  for (const [directory, workspace] of Object.entries(lock.workspaces)) {
    const declared = {
      ...workspace.dependencies,
      ...workspace.devDependencies,
      ...workspace.optionalDependencies,
      ...workspace.peerDependencies
    }

    for (const name of Object.keys(declared)) {
      const nested = lock.packages[`${workspace.name}/${name}`]
      const resolved = (nested ?? lock.packages[name])?.[0]

      if (resolved?.startsWith(`${name}@workspace:`)) continue

      if (!resolved) throw new Error(`Missing lock entry for ${name} in ${directory || "."}`)
      const split = resolved.lastIndexOf("@")
      const pkg = resolved.slice(0, split)
      const current = resolved.slice(split + 1)

      if (!stable.test(current) || pkg !== name) continue

      if (!dependencies.has(resolved)) dependencies.set(resolved, { name, current, owners: [] })
      dependencies.get(resolved).owners.push(directory || ".")
    }
  }

  return [...dependencies.values()].sort((a, b) => a.name.localeCompare(b.name))
}

async function latest({ name }) {
  const url = "https://registry.npmjs.org/-/package/" + name.replace("/", "%2f") + "/dist-tags"
  const response = await Bun.fetch(url, { signal: AbortSignal.timeout(10000) })

  if (!response.ok) throw new Error(`npm HTTP ${response.status}`)
  const tags = await response.json()

  if (!stable.test(tags.latest)) throw new Error("No stable latest tag")

  return tags.latest
}

export async function updatesFor(dependencies, lookup = latest) {
  const updates = []
  const unavailable = []

  for (let i = 0; i < dependencies.length; i += 8) {
    const batch = dependencies.slice(i, i + 8)
    const results = await Promise.allSettled(batch.map(lookup))

    for (const [index, result] of results.entries()) {
      const dependency = batch[index]

      if (result.status === "rejected") {
        unavailable.push({ name: dependency.name, reason: String(result.reason) })
      } else if (Bun.semver.order(result.value, dependency.current) > 0) {
        updates.push({ ...dependency, latest: result.value })
      }
    }
  }

  return { checked: dependencies.length - unavailable.length, unavailable, updates }
}

export function libraryFindings(findings, libraries) {
  // Fallow 4 emits a finding per exceeded threshold. Rotate each function only once.
  const functions = new Map()

  for (const { details: { path, name, line, col, cognitive, line_count } } of findings) {
    if (!libraries.some(({ directory }) => path.startsWith(`${directory}/src/`))) continue

    functions.set(`${path}:${line}:${col}`, { path, name, line, cognitive, lines: line_count })
  }

  return [...functions.values()]
}

async function scan() {
  const workspaces = await discoverWorkspaces()
  const libraries = workspaces.filter(({ policy }) => policy?.kind === "library")
  const lock = Bun.JSONC.parse(await Bun.file(`${root}/bun.lock`).text())

  const result = Bun.spawnSync([process.execPath, "run", "lint:complexity", "--format", "json", "--no-cache"], {
    cwd: root,
    stderr: "inherit"
  })

  const findings = result.success ? libraryFindings(JSON.parse(result.stdout.toString()).findings, libraries) : null

  return { ...await updatesFor(directDependencies(lock)), findings }
}

function priority({ name, current, latest }) {
  const [major, minor] = current.split(".")
  const size = latest.startsWith(`${major}.${minor}.`) ? 0 : latest.startsWith(`${major}.`) ? 1 : 2

  return size + (name === "effect" ? 0 : name.startsWith("@effect/") ? 3 : 6)
}

export function select(
  { checked, updates, unavailable, findings },
  day = Temporal.Now.plainDateISO("Europe/Zurich").dayOfWeek - 1
) {
  const ranked = updates.toSorted((a, b) => priority(a) - priority(b) || a.name.localeCompare(b.name))

  const candidates = findings?.filter(({ lines }) => lines <= 100)
    .sort((a, b) => b.cognitive - a.cognitive || a.path.localeCompare(b.path) || a.line - b.line)
    .slice(0, 7)

  return {
    checked,
    unavailable,
    updateCount: updates.length,
    update: ranked[0] ?? null,
    effectUpdates: ranked.filter(({ name }) => name.startsWith("@effect/"))
      .map(({ name, current, latest }) => ({ name, current, latest })),
    findingCount: findings?.length ?? null,
    review: candidates?.length ? candidates[day % candidates.length] : null
  }
}

// Check the index before validation and again on the clean publishing runner.
export function checkPatch(target, numstat, summary) {
  const owner = target.split("/").slice(0, 2).join("/")

  if (policies[owner]?.kind !== "library" || !target.startsWith(`${owner}/src/`) || summary.trim()) {
    throw new Error("Expected edits to existing handwritten files only")
  }

  let sourceEdited = false
  let tests = 0
  let lines = 0

  for (const row of numstat.trimEnd().split("\n")) {
    const [added, removed, file] = row.split("\t")
    lines += Number(added) + Number(removed)

    if (file === target) {
      sourceEdited = true
      continue
    }

    if (file?.startsWith(`${owner}/test/`) && file.endsWith(".test.ts")) {
      tests++
    } else {
      throw new Error(`Out of scope: ${file}`)
    }
  }

  if (!sourceEdited || tests !== 1 || !Number.isFinite(lines) || lines > 120) {
    throw new Error("Expected the selected source, one test file and at most 120 changed lines")
  }
}

if (import.meta.main) {
  const mode = Bun.argv[2]

  if (mode === "scan") {
    console.log(JSON.stringify(await scan(), null, 2))
  } else if (mode === "select") {
    const selection = select(await Bun.stdin.json())
    const memory = await Bun.file(`${root}/.github/agent-memory/daily-vfs-review.md`).text()

    if (Bun.argv[3]) await Bun.write(Bun.argv[3], JSON.stringify(selection))

    console.log("Use .agents/skills/daily-vfs-review/SKILL.md for this review.")
    console.log("Selection (null findingCount means Fallow failed).")
    console.log(JSON.stringify(selection, null, 2))
    console.log(memory)
  } else if (mode === "guard") {
    checkPatch(Bun.argv[3], await $`git diff --cached --numstat`.text(), await $`git diff --cached --summary`.text())
  } else {
    throw new Error("Expected scan, select or guard <selected source path>")
  }
}
