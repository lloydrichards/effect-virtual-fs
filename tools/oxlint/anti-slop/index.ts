import { eslintCompatPlugin } from "@oxlint/plugins"
import { withModes } from "./modes/wrap.ts"

import { maxTernaryDepthRule } from "./rules/max-ternary-depth.ts"
import { noChainedTypeAssertionsRule } from "./rules/no-chained-type-assertions.ts"
import { noKnownValueWideningRule } from "./rules/no-known-value-widening.ts"
import { noModuleMockingRule } from "./rules/no-module-mocking.ts"
import { noObjectParametersRule } from "./rules/no-object-parameters.ts"
import { noReduceAccumulatorCopyRule } from "./rules/no-reduce-accumulator-copy.ts"
import { noReflectApplyRule } from "./rules/no-reflect-apply.ts"
import { noUnknownParametersRule } from "./rules/no-unknown-parameters.ts"
import { noUnknownReturnsRule } from "./rules/no-unknown-returns.ts"
import { noUnknownTypeAliasesRule } from "./rules/no-unknown-type-aliases.ts"
import { noUnsafeDictionaryTypeRule } from "./rules/no-unsafe-dictionary-type.ts"
import { noWidenThenAssertRule } from "./rules/no-widen-then-assert.ts"
import { requirePublicEffectFnSignatureRule } from "./rules/require-public-effect-fn-signature.ts"
import { requirePublicInternalAliasTypeRule } from "./rules/require-public-internal-alias-type.ts"
import { requireReadableSpacingRule } from "./rules/require-readable-spacing.ts"
import { requireSafetyCommentForTypeAssertionRule } from "./rules/require-safety-comment-for-type-assertion.ts"

/** Generic Oxlint rules that reject low-evidence and low-signal implementation patterns. */
const antiSlopPlugin = eslintCompatPlugin({
  meta: { name: "anti-slop" },
  rules: {
    "max-ternary-depth": maxTernaryDepthRule,
    "no-reduce-accumulator-copy": noReduceAccumulatorCopyRule,
    "no-chained-type-assertions": noChainedTypeAssertionsRule,
    "no-known-value-widening": noKnownValueWideningRule,
    "no-module-mocking": noModuleMockingRule,
    "no-object-parameters": noObjectParametersRule,
    "require-public-effect-fn-signature": requirePublicEffectFnSignatureRule,
    "require-public-internal-alias-type": requirePublicInternalAliasTypeRule,
    "no-reflect-apply": noReflectApplyRule,
    "no-unsafe-dictionary-type": noUnsafeDictionaryTypeRule,
    "no-unknown-parameters": noUnknownParametersRule,
    "no-unknown-returns": noUnknownReturnsRule,
    "no-unknown-type-aliases": noUnknownTypeAliasesRule,
    "no-widen-then-assert": noWidenThenAssertRule,
    "require-readable-spacing": requireReadableSpacingRule,
    "require-safety-comment-for-type-assertion": requireSafetyCommentForTypeAssertionRule
  }
})

export default withModes(antiSlopPlugin)
