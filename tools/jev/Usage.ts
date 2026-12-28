import { OpenAiConfig } from "@effect/ai-openai"
import { Effect, Option, Schema } from "effect"
import { HttpClient } from "effect/http"

const count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))

const Billing = Schema.Struct({
  usage: Schema.Struct({
    input_tokens: count,
    output_tokens: count,
    input_tokens_details: Schema.Struct({
      cached_tokens: count,
      cache_write_tokens: count,
      cache_write_tokens_details: Schema.optionalKey(
        Schema.Struct({
          ttl_30m_tokens: count,
          ttl_12h_tokens: count
        })
      )
    })
  })
})

const decode = Schema.decodeUnknownOption(Billing)

// Standard gpt-6-luna Decisions prices per million tokens, December 2026.
// https://developers.openai.com/api/docs/pricing
function estimate({ usage }: typeof Billing.Type) {
  const {
    input_tokens: input,
    output_tokens: output,
    input_tokens_details: details
  } = usage

  const read = details.cached_tokens

  // Decisions defaults to 30 minutes when it reports only aggregate writes.
  const brief = details.cache_write_tokens_details
    ? details.cache_write_tokens_details.ttl_30m_tokens
    : details.cache_write_tokens

  const extended = details.cache_write_tokens_details?.ttl_12h_tokens ?? 0
  const ordinary = input - read - brief - extended

  if (ordinary < 0 || brief + extended !== details.cache_write_tokens) {
    return Option.none()
  }

  const rate = input > 272000 ? 2 : 1

  const usd = (rate * (ordinary * 0.1 + read * 0.01 + brief * 0.125 + extended * 0.25)) /
    1_000_000

  return Option.some({ input, output, read, brief, extended, usd })
}

// DecisionModel exposes totals only. Read the cache counters from the same
// buffered HTTP response, keeping the meter local to this request.
export const metered = Effect.fnUntraced(function*<A, E, R>(
  request: Effect.Effect<A, E, R>
) {
  let usage: ReturnType<typeof estimate> = Option.none()

  const response = yield* request.pipe(
    OpenAiConfig.withClientTransform(
      HttpClient.tap((res) =>
        Effect.map(res.json, (body) => {
          usage = Option.flatMap(decode(body), estimate)
        })
      )
    )
  )

  return { response, usage: Option.getOrUndefined(usage) }
})
