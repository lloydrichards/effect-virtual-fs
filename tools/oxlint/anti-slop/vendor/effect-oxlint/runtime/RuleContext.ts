/**
 * Effect service wrapping the oxlint rule context.
 *
 * Provides effectful access to the linting context — file info,
 * source code queries, diagnostics reporting, and rule options.
 *
 * @since 0.1.0
 */
import type {
  Context as OxlintContext,
  Diagnostic as OxlintDiagnostic,
  LanguageOptions,
  Options,
  Settings,
  SourceCode
} from "@oxlint/plugins"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

/**
 * The lint rule context, provided as an Effect service.
 *
 * Available inside `Rule.define`'s `create` generator and every
 * visitor handler via `yield* RuleContext`.
 *
 * @since 0.1.0
 */
export class RuleContext extends Context.Service<
  RuleContext,
  {
    /** Report a lint diagnostic for the current file. */
    readonly report: (diagnostic: OxlintDiagnostic) => Effect.Effect<void>
    /** Rule ID in `plugin/rule` form. */
    readonly id: string
    /** Absolute path of the file being linted. */
    readonly filename: string
    /** Current working directory. */
    readonly cwd: string
    /** Raw rule options (JSON values). */
    readonly options: Readonly<Options>
    /** Source code access (tokens, comments, text, scope, etc.). */
    readonly sourceCode: SourceCode
    /** Language / parser options for this file. */
    readonly languageOptions: Readonly<LanguageOptions>
    /** Shared settings from the oxlint config. */
    readonly settings: Readonly<Settings>
  }
>()("oxlint-plugin-effect/vendor/effect-oxlint/RuleContext") {}

// ---------------------------------------------------------------------------
// Constructor from raw oxlint Context
// ---------------------------------------------------------------------------

/**
 * Build a `RuleContext` value from the raw oxlint `Context`.
 *
 * @internal
 */
export const fromOxlintContext = (ctx: OxlintContext): RuleContext["Service"] =>
  RuleContext.of({
    report: (diagnostic) => Effect.sync(() => ctx.report(diagnostic)),
    id: ctx.id,
    filename: ctx.filename,
    cwd: ctx.cwd,
    options: ctx.options,
    sourceCode: ctx.sourceCode,
    languageOptions: ctx.languageOptions,
    settings: ctx.settings
  })
