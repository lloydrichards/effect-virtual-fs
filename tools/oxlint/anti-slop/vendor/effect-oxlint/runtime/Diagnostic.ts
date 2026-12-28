import type { Diagnostic as OxlintDiagnostic, DiagnosticData, Ranged } from "@oxlint/plugins"

export const make = (opts: {
  readonly node: Ranged
  readonly message: string
  readonly data?: DiagnosticData
}): OxlintDiagnostic => ({
  node: opts.node,
  message: opts.message,
  data: opts.data
})
