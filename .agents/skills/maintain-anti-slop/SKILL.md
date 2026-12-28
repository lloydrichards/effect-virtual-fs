---
name: maintain-anti-slop
description: Import or update vendored Oxlint rules, helpers, registrations and provenance in effect-virtual-fs.
---

# Maintain the VFS lint plugins

Check the [policy](../../../.okf/decisions/repository-validation.md), [local deviations](../../../tools/oxlint/anti-slop/UPSTREAM.md)
and [root config](../../../oxlint.config.ts). Use the [ratchet skill](../ratchet-anti-slop-rule/SKILL.md) for rollout.

1. Compare the local implementation with its recorded source and proposed revision. Check rule IDs, options, diagnostic
   locations, dependencies and licenses. Import only selected rules and required helpers. Record the exact source, notices
   and local adaptations alongside the plugin.
2. Keep VFS public signature and identity checks, untraced library functions, native adapters, Schema decoding and typed
   failures intact. Treat valid platform and protocol operations as counterexamples. Keep snapshot edits in the generator.
3. Register the plugin in the existing Oxlint config. Shared native Effect diagnostic severities and file exceptions belong
   in the shared TypeScript preset. Check later overrides on representative files. Keep model-backed review separate.
4. Exercise each custom rule in [the owning suite](../../../tools/oxlint/test/run.mjs) with a rejected example and a
   passing near miss. Verify the diagnostic ID and location, aliases, shadowed bindings and the intended file scope.
   For test rules exercise @effect/vitest, it.effect, assertion helpers and compile-only negative cases.
5. Build before type-aware lint. Run `bun run test:tooling`, `bun run lint`, `bun run type-check` and the relevant
   workspace checks. Compare counts on identical inputs before promoting enforcement.

Adapted from [effect-atproto](https://github.com/lloydrichards/effect-atproto/tree/e92e9cd41679cba511740da797007b76903bc155/.agents/skills/maintain-anti-slop).
