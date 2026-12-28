import type { OxlintOverride } from "oxlint"
import { lintAreas } from "../checks/repository.mjs"
import coverage from "./coverage.json" with { type: "json" }

const wrapped = new Set(["anti-slop", "landmines", "ai-guard", "effect", "anti-slop-effect"])

export function rollout(
  entries: Record<string, string | ReadonlyArray<string>>,
  areas: Record<string, Array<string>> = lintAreas
) {
  const rules: NonNullable<OxlintOverride["rules"]> = {}
  const overrides: Array<OxlintOverride> = []

  for (const [id, scope] of Object.entries(entries)) {
    if (scope === "audit") continue

    if (scope === "all") {
      rules[id] = "error"
      continue
    }

    if (typeof scope === "string" || new Set(scope).size !== scope.length) throw new Error("Invalid coverage for " + id)
    // Only JS plugins with the diff adapter accept mode. Native checks are enabled by area.

    if (wrapped.has(id.split("/")[0] ?? "")) rules[id] = ["error", { mode: "changed" }]

    const files = scope.flatMap((area) => {
      if (!Object.hasOwn(areas, area)) throw new Error("Unknown lint area " + area)

      // Oxlint treats a slashless pattern as a basename at every depth. Anchor root files explicitly.
      return (areas[area] ?? []).map((pattern) => pattern.includes("/") ? pattern : "./" + pattern)
    })

    if (files.length) overrides.push({ files, rules: { [id]: "error" } })
  }

  return { rules, overrides }
}

export const ratchet = rollout(coverage)
