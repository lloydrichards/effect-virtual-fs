import { eslintCompatPlugin } from "@oxlint/plugins"
import { withModes } from "../modes/wrap.ts"
import { noTestCodeInSrcRule } from "./rules/no-test-code-in-src.ts"

import { noManualEffectErrorTagRule } from "./rules/no-manual-effect-error-tag.ts"
import { noManualTagComparisonRule } from "./rules/no-manual-tag-comparison.ts"
import { noManualTaggedConstructionRule } from "./rules/no-manual-tagged-construction.ts"
import { noNetworkInTransaction } from "./rules/no-network-in-transaction.ts"
import { noPackageSpansRule } from "./rules/no-package-spans.ts"

import { noRedactedTelemetry } from "./rules/no-redacted-telemetry.ts"
import { noUnboundedRetryRule } from "./rules/no-unbounded-retry.ts"
import { requireCauseWhenNarrowingRule } from "./rules/require-cause-when-narrowing.ts"
import { noDetachedFiber, noUnboundedBuffer } from "./rules/resource-lifetime.ts"
import { noConstantRetryFilter, noInputSizedConcurrency, reviewRetryFilter } from "./rules/review-options.ts"
import { throwInEffectGenRule } from "./rules/throw-in-effect-gen.ts"

/** Oxlint rules for the repository’s Effect conventions. */
const antiSlopEffectPlugin = eslintCompatPlugin({
  meta: { name: "anti-slop-effect" },
  rules: {
    "no-test-code-in-src": noTestCodeInSrcRule,
    "no-detached-fiber": noDetachedFiber,
    "no-unbounded-buffer": noUnboundedBuffer,
    "no-redacted-telemetry": noRedactedTelemetry,
    "no-unbounded-retry": noUnboundedRetryRule,
    "no-input-sized-concurrency": noInputSizedConcurrency,
    "no-constant-retry-filter": noConstantRetryFilter,
    "review-retry-filter": reviewRetryFilter,
    "throw-in-effect-gen": throwInEffectGenRule,
    "require-cause-when-narrowing": requireCauseWhenNarrowingRule,
    "no-manual-effect-error-tag": noManualEffectErrorTagRule,
    "no-manual-tag-comparison": noManualTagComparisonRule,
    "no-manual-tagged-construction": noManualTaggedConstructionRule,
    "no-network-in-transaction": noNetworkInTransaction,
    "no-package-spans": noPackageSpansRule
  }
})

export default withModes(antiSlopEffectPlugin)
