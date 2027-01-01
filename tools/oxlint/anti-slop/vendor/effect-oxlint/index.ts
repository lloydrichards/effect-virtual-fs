import { requireForceKillAfter } from "../../effect/rules/require-force-kill-after.ts"
import { concurrencyRule } from "../../effect/shared/concurrency.ts"
import { withModes } from "../../modes/wrap.ts"
import { noEagerAcquire } from "./rules/no-eager-acquire.ts"
import { noManagedRuntimeInEffect } from "./rules/no-managed-runtime-in-effect.ts"
import { noRunCollectOnUnboundedStream } from "./rules/no-run-collect-on-unbounded-stream.ts"
import { noSilentCatchAll } from "./rules/no-silent-catch-all.ts"

export default withModes({
  meta: { name: "effect" },
  rules: {
    requireForceKillAfter,
    noEagerAcquire,
    noManagedRuntimeInEffect,
    noRunCollectOnUnboundedStream,
    noSilentCatchAll,
    noUnboundedConcurrency: concurrencyRule("unbounded")
  }
})
