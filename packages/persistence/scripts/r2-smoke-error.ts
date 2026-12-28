import { Data } from "effect"

export class R2SmokeError extends Data.TaggedError("R2SmokeError")<{ readonly message: string }> {}
