/// <reference types="bun" />

import { access, readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

export const root = fileURLToPath(new URL("../../", import.meta.url))

const config = "@repo/config-typescript"

const core = "@effect-vfs/core"

const preview = "@effect-vfs/effect-preview"

const memory = "@effect-vfs/memory"

const persistence = "@effect-vfs/persistence"

const nfs = "@effect-vfs/nfs"

const node = "@effect-vfs/node"

/** @import { DiscoveredWorkspace, RepositoryPolicy } from "./repository.mjs" */

/**
 * @param {RepositoryPolicy["runtime"]} runtime
 * @param {ReadonlyArray<string>} allowedDependencies
 * @param {RepositoryPolicy["tests"]} tests
 * @returns {RepositoryPolicy}
 */
const library = (runtime, allowedDependencies, tests) => ({
  kind: "library",
  runtime,
  effects: true,
  documentation: "public",
  tests,
  allowedDependencies: [...allowedDependencies, config]
})

/** @type {typeof library} */
const application = (runtime, allowedDependencies, tests) => ({
  kind: "application",
  runtime,
  effects: true,
  documentation: { reason: "Application entrypoints are not published library APIs." },
  tests,
  allowedDependencies: [...allowedDependencies, config]
})

// Manifests discover packages and exports. This registry records only policy choices.
/** @type {Readonly<Record<string, RepositoryPolicy>>} */
export const policies = {
  "packages/config-typescript": {
    kind: "configuration",
    runtime: "none",
    effects: { reason: "JSON compiler configuration has no Effect implementation." },
    documentation: { reason: "Compiler presets are configuration exports, not TypeScript APIs." },
    tests: { reason: "Compiler presets are exercised by workspace type checks." },
    allowedDependencies: []
  },
  "packages/effect-preview": {
    kind: "generated",
    runtime: "mixed",
    effects: { reason: "Pinned upstream output is checked by sync, type, consumer and runtime suites." },
    documentation: { reason: "Private generated upstream snapshot; downstream public modules own documentation." },
    tests: { shared: "effect-preview", tooling: ["test:types", "test:sync", "test:consumer"] },
    allowedDependencies: [config]
  },
  "packages/core": library("mixed", [preview], { shared: "core", runtime: ["test:packed"] }),
  "packages/memory": library("mixed", [core], { shared: "memory", runtime: ["test:host"] }),
  "packages/nfs": library("mixed", [core], { shared: "nfs" }),
  "packages/persistence": library("mixed", [core], {
    shared: "persistence",
    runtime: ["test:pg", "test:d1"],
    operator: ["test:r2", "test:r2:fault", "test:r2:volume", "test:d1:remote"]
  }),
  "apps/demo-overlay": application("bun", [core], { shared: "demo-overlay" }),
  "apps/demo-agent-tools": application("bun", [core], { shared: "demo-agent-tools" }),
  "apps/demo-alchemy": application("bun", [core, persistence], { shared: "demo-alchemy", operator: ["test:live"] }),
  "apps/virtual-build": application("bun", [core, memory], { shared: "virtual-build" }),
  "packages/node": library("node", [core], { runtime: ["test", "test:consumer", "test:mounted"] }),
  "apps/demo-r2-nfs": application("bun", [core, nfs, persistence], { operator: ["verify-mount"] }),
  "apps/demo-typescript-workbench": application("node", [core, node], { runtime: ["test"] }),
  "apps/docs": application("mixed", [core, memory, persistence], {
    tooling: ["test"],
    runtime: ["test:integration", "test:browser"]
  }),
  "apps/nfs-preview": application("bun", [core, nfs], {
    runtime: ["pynfs-gate"],
    operator: ["linux-mount-gate", "verify-mount"]
  }),
  "apps/scratchpad": application("bun", [core, memory, persistence], {
    reason: "Type-checked experiments have no runtime suite."
  })
}

export const sharedTestProjects = Object.entries(policies).flatMap(([directory, policy]) => {
  const name = policy.tests?.shared

  return name ? [{ directory, name }] : []
})

/**
 * @param {ReadonlyArray<DiscoveredWorkspace>} workspaces
 * @param {Array<string>} errors
 */
function validateTestQualification(workspaces, errors) {
  const shared = new Set()

  for (const { directory, manifest, policy } of workspaces) {
    if (!policy) continue

    const { shared: project, tooling = [], runtime = [], operator = [], reason } = policy.tests ?? {}
    const scripts = [...tooling, ...runtime, ...operator]

    if (!project && scripts.length === 0 && !reason?.trim()) {
      errors.push(`${directory}: tests need an explicit qualification or exclusion reason`)
      continue
    }

    for (const script of project ? ["test", ...scripts] : scripts) {
      if (!manifest.scripts?.[script]?.trim()) errors.push(`${directory}: tests refer to unknown script ${script}`)
    }

    if (project) {
      if (shared.has(project)) errors.push(`${directory}: duplicate shared test project ${project}`)
      shared.add(project)

      const selector = manifest.scripts?.test?.match(/(?:^|\s)--project(?:\s+|=)(["']?)([\w.-]+)\1(?=\s|$)/)?.[2]

      if (selector !== project) {
        errors.push(`${directory}: test script must select shared test project ${project}`)
      }
    }
  }
}

/** @param {string} filename */
async function readManifest(filename) {
  /** @type {unknown} */
  const value = JSON.parse(await readFile(filename, "utf8"))

  return value
}

export async function discoverWorkspaces(directory = root, registry = policies) {
  // The daily publish guard imports policy on a clean checkout before dependencies are installed.
  const Schema = await import("effect/Schema")

  const isRootManifest = Schema.is(Schema.Struct({ workspaces: Schema.Array(Schema.String) }))

  const strings = Schema.optionalKey(Schema.Record(Schema.String, Schema.String))

  const name = Schema.String.check(Schema.isPattern(/\S/))

  // Preserve the original object. publicEntries checks the full exports map, including extra conditions.
  const isWorkspaceManifest = Schema.is(Schema.Struct({
    name,
    private: Schema.optionalKey(Schema.Boolean),
    scripts: strings,
    dependencies: strings,
    devDependencies: strings,
    peerDependencies: strings
  }))

  const manifest = await readManifest(path.join(directory, "package.json"))

  if (!isRootManifest(manifest)) throw new Error("Expected a workspace pattern list in package.json")

  /** @type {Set<string>} */
  const found = new Set()

  for (const pattern of manifest.workspaces) {
    for await (const file of new Bun.Glob(`${pattern}/package.json`).scan({ cwd: directory })) {
      found.add(path.posix.dirname(file))
    }
  }

  return Promise.all(
    [...found].sort((a, b) => a.localeCompare(b)).map(async (workspace) => {
      const manifest = await readManifest(path.join(directory, workspace, "package.json"))

      if (!isWorkspaceManifest(manifest)) {
        if (!Schema.is(Schema.Struct({ name }))(manifest)) {
          throw new Error(workspace + ": missing workspace package name")
        }

        throw new Error(workspace + ": invalid workspace package manifest")
      }

      return { directory: workspace, manifest, policy: registry[workspace] }
    })
  )
}

/** @param {Pick<DiscoveredWorkspace, "directory" | "manifest">} workspace */
export function publicEntries(workspace) {
  const entries = workspace.manifest.exports

  if (entries === undefined) return []

  if (entries === null || typeof entries !== "object" || Array.isArray(entries)) {
    throw new Error(`${workspace.directory}: unsupported exports map; use explicit typed subpaths`)
  }

  /** @type {Array<[string, unknown]>} */
  const targets = Object.entries(entries)

  return targets.flatMap(([subpath, target]) => {
    if (target === null) return []

    if (subpath === "./package.json" && target === "./package.json") return []

    const unsupported = () =>
      new Error(
        `${workspace.directory}: unsupported public export ${subpath}; use dist declarations and a matching import target`
      )

    if (
      typeof target !== "object" || Array.isArray(target) || !("types" in target) || !("import" in target) ||
      typeof target.types !== "string" ||
      typeof target.import !== "string"
    ) {
      throw unsupported()
    }

    if (
      (subpath !== "." && !subpath.startsWith("./")) || subpath.includes("*") ||
      !target.types.startsWith("./dist/") || !target.types.endsWith(".d.ts") ||
      target.types !== `./${path.posix.normalize(target.types)}` || target.types.includes("\\") ||
      target.types.slice("./dist/".length).split("/").some((part) => part === "." || part === "..") ||
      target.import !== target.types.replace(/\.d\.ts$/, ".js") ||
      Object.keys(target).some((condition) => condition !== "types" && condition !== "import")
    ) throw unsupported()

    return [{
      subpath,
      source: path.posix.join(
        workspace.directory,
        target.types.replace(/^\.\/dist\//, "src/").replace(/\.d\.ts$/, ".ts")
      )
    }]
  })
}

/** @param {ReadonlyArray<DiscoveredWorkspace>} [workspaces] */
export async function validateInventory(workspaces, directory = root, registry = policies) {
  workspaces ??= await discoverWorkspaces(directory, registry)
  /** @type {Array<string>} */
  const errors = []
  const directories = new Set(workspaces.map((workspace) => workspace.directory))
  const names = new Set(workspaces.map((workspace) => workspace.manifest.name))

  validateTestQualification(workspaces, errors)

  if (names.size !== workspaces.length) errors.push("Workspace package names must be unique.")

  for (const stale of Object.keys(registry).filter((key) => !directories.has(key))) {
    errors.push(`Policy refers to missing workspace ${stale}`)
  }

  for (const workspace of workspaces) {
    const { manifest, policy } = workspace
    const prefix = workspace.directory

    if (typeof manifest.name !== "string" || manifest.name.trim().length === 0) {
      errors.push(`${prefix}: missing workspace package name`)
    }

    if (!policy) {
      errors.push(`${prefix}: missing repository validation policy`)
      continue
    }

    if (!["library", "application", "generated", "configuration"].includes(policy.kind)) {
      errors.push(`${prefix}: invalid package kind`)
    }

    if (!["mixed", "bun", "node", "browser", "none"].includes(policy.runtime)) {
      errors.push(`${prefix}: invalid runtime policy`)
    }

    if (policy.effects !== true && !policy.effects?.reason?.trim()) {
      errors.push(`${prefix}: effects needs an explicit policy or exclusion reason`)
    }

    if (policy.documentation !== "public" && !policy.documentation?.reason?.trim()) {
      errors.push(`${prefix}: documentation needs an explicit policy or exclusion reason`)
    }

    if (manifest.private !== true && policy.kind !== "library") {
      errors.push(`${prefix}: published package must have library policy`)
    }

    if (!Array.isArray(policy.allowedDependencies)) {
      errors.push(`${prefix}: missing dependency policy`)
      continue
    }

    for (const dependency of policy.allowedDependencies) {
      if (typeof dependency !== "string" || !names.has(dependency)) {
        errors.push(`${prefix}: policy names unknown workspace ${dependency}`)
      }
    }

    for (
      const dependency of Object.keys({
        ...manifest.dependencies,
        ...manifest.devDependencies,
        ...manifest.peerDependencies
      })
    ) {
      if (names.has(dependency) && !policy.allowedDependencies.includes(dependency)) {
        errors.push(`${prefix}: dependency on ${dependency} violates package direction`)
      }
    }

    if (policy.effects === true) {
      try {
        await access(path.join(directory, prefix, "tsconfig.json"))
      } catch {
        errors.push(`${prefix}: Effect diagnostics require tsconfig.json`)
      }
    }

    if (policy.kind !== "library") continue

    if (policy.documentation !== "public") errors.push(`${prefix}: published libraries require public documentation`)

    if (publicEntries(workspace).length === 0) errors.push(`${prefix}: published library has no typed public exports`)

    for (const entry of publicEntries(workspace)) {
      try {
        await access(path.join(directory, entry.source))
      } catch {
        errors.push(`${prefix}: ${entry.subpath} has no source ${entry.source}`)
      }
    }
  }

  if (errors.length > 0) throw new Error(errors.join("\n"))

  return [...workspaces]
}

if (import.meta.main) {
  const workspaces = await validateInventory()
  const published = workspaces.filter((workspace) => workspace.policy?.kind === "library")
  console.log(
    `Repository policy covers ${workspaces.length} workspaces and ${
      published.reduce((sum, workspace) => sum + publicEntries(workspace).length, 0)
    } public entrypoints.`
  )
}

// Audit and enforcement share positive globs. New source layouts need an explicit owner.
export const lintAreas = {
  root: ["*.*"],
  tooling: ["tools/**", "scripts/**"],
  ...Object.fromEntries(
    Object.keys(policies).flatMap((workspace) => {
      const name = workspace.split("/")[1]

      return [
        [name, [workspace + "/src/**", workspace + "/app/**"]],
        [
          name + "-test",
          ["test", "mounted", "compatibility", "contracts", "typetest"].map((dir) => workspace + "/" + dir + "/**")
        ],
        [name + "-bench", [workspace + "/benchmarks/**"]],
        [name + "-tools", [workspace + "/*.*", workspace + "/scripts/**"]]
      ]
    })
  )
}
