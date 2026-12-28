---
name: ratchet-anti-slop-rule
description: Measure an Oxlint rule by VFS workspace and area, plan focused cleanups and progressively expand enforcement without weakening existing checks.
---

# Ratchet a VFS lint rule

Start with the [validation policy](../../../.okf/decisions/repository-validation.md). Identify the behavior to protect
and a legitimate counterexample. For upstream changes use [maintain-anti-slop](../maintain-anti-slop/SKILL.md).

## Measure

- Run `bun run build` before type-aware checks. Verify representative paths participate, including tests and app code.
- For an unregistered rule, copy the root config to `oxlint.candidate.ts` beside it and enable the candidate there.
  Put one failing example and one passing near miss in temporary files under a representative path. Run
  `bun run oxlint --type-aware --disable-nested-config -c oxlint.candidate.ts --format=json <bad.ts> <good.ts>`.
  Check that both files participated and only the failing example produced the expected rule ID and location.
  Check later overrides. Remove the examples before measuring debt and keep the temporary config and reports out of commits.
- Inventory whole files, including clean areas. Separate library source, tests, benchmarks, apps and tooling.
  Check the command status, file count, ownership and diagnostics. An empty selection or broken plugin cannot prove zero.

## Promote

Work on one cause at a time, preferably finishing an area. Turn false positives into passing fixtures before expanding
coverage. Preserve typed failures, resource lifetime, ordering, sparse arrays, byte ownership and public signatures.
Avoid casts, new suppressions, broader ignores and historical debt snapshots to make a count pass.

Add accepted and rejected examples to `tools/oxlint/test/cases.mjs` when the root or boundary audit config
includes the rule. Run `bun run test:tooling` then. The shared fixture runner cannot see temporary configs.

Require full-file errors in clean areas. Use changed-line checks only for rules with a tested diff adapter.
Compare stacked PRs to their immediate parent. Verify untracked files, multiline reports, untouched findings in
promoted areas and full scanning when Git cannot compute the diff. Native rules need explicit clean-area overrides.

Recount with identical inputs, promote at zero and repeat until every applicable area uses full enforcement.
Run `bun run check`, `bun run test:tooling`, affected tests and `bun run validate` for the completed stack.
Report the rule, areas, before and after counts, newly enforced scope and remaining cases.

Adapted from [effect-atproto](https://github.com/lloydrichards/effect-atproto/tree/e92e9cd41679cba511740da797007b76903bc155/.agents/skills/ratchet-anti-slop-rule).
