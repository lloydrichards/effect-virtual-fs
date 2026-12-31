import { expect, it } from "bun:test"
import { Array as Arr, ConfigProvider, Effect, Layer, Option, Predicate, Schema, String as Text } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import { fail } from "node:assert"
import { accuracy, benchmark, benchmarkIds, calibration } from "./Calibration.ts"
import { requests } from "./Chunks.ts"
import { approvalId, cacheEntries, eligible, openAi, preview, questions, review, reviewAll } from "./Review.ts"
import { fowler, source as sourceRules, tests } from "./Rules.ts"

const path = "packages/core/src/Example.ts"

const text = "function first() { return 1 }\nfunction second() { return 2 }"

const batch = questions(path, text, new Set([2]))

it("applies file questions once and scopes function questions to changed functions", () => {
  const all = questions(path, text, "all")
  const scopes = Arr.map(batch, (item) => item.scope)

  expect(all).toHaveLength(26)
  expect(batch).toHaveLength(23)
  expect(new Set(Arr.map(batch, (item) => item.rule.id)).size).toBe(23)
  expect(Arr.filter(scopes, (scope) => scope !== "file")).toEqual(
    Arr.replicate("2:1-2:30", 3)
  )
  expect(questions("apps/pds/test/Pds.test.ts", text, "all")).toMatchObject([
    { rule: { id: "anti-slop-effect-jev/test-cannot-fail" }, scope: "file" }
  ])
})

it("selects one rule and skips files outside that rule's scope", () => {
  const rule = Option.some("anti-slop-effect-jev/error-as-value")

  expect(questions(path, text, "all", rule)).toMatchObject([
    { rule: { id: "anti-slop-effect-jev/error-as-value" }, scope: "file" }
  ])
  expect(questions("apps/pds/test/Pds.test.ts", text, "all", rule)).toEqual([])
})

it("binds approval to the selected rules and function scopes for the same blob", () => {
  const select = (id: string, line = 2) =>
    preview({ path, text, blob: "same", questions: questions(path, text, new Set([line]), Option.some(id)) })

  const first = select("anti-slop-effect-jev/error-as-value")
  const second = select("anti-slop-effect-jev/shallow-service")

  expect(first.questions).toBe(1)
  expect(second.questions).toBe(1)
  expect(first).not.toEqual(second)
  expect(first.selection).toEqual([{ rule: "anti-slop-effect-jev/error-as-value", scope: "file" }])

  const rule = "anti-slop-martinfowler-jev/mysterious-name"
  expect(select(rule, 1).selection).toEqual([{ rule, scope: "1:1-1:29" }])
  expect(select(rule, 2).selection).toEqual([{ rule, scope: "2:1-2:30" }])
})

it("reviews workspace examples and limits their tests to the test rule", () => {
  const entry = "apps/demo-overlay/main.ts"
  const test = "apps/demo-overlay/test/explorer.test.ts"

  expect(eligible(entry)).toBe(true)
  expect(eligible(test)).toBe(true)
  expect(questions(entry, text, "all")).toEqual(questions(path, text, "all"))
  expect(questions(test, text, "all")).toMatchObject([
    { rule: { id: "anti-slop-effect-jev/test-cannot-fail" }, scope: "file" }
  ])
})

it("excludes generated output, declaration files and unrelated paths", () => {
  expect(eligible(path)).toBe(true)
  expect(eligible("packages/effect-preview/src/index.ts")).toBe(false)
  expect(eligible("packages/core/contracts/ApiTypes.ts")).toBe(false)
  expect(eligible("packages/node/compatibility/consumer.ts")).toBe(false)
  expect(eligible("apps/client/src/Composer.tsx")).toBe(true)
  expect(eligible("packages/core/dist/index.ts")).toBe(false)
  expect(eligible("apps/client/src/index.d.ts")).toBe(false)
  expect(eligible("apps/demo-overlay/node_modules/effect/index.ts")).toBe(
    false
  )
  expect(eligible("apps/demo-overlay/generated/client.ts")).toBe(false)
  expect(eligible("apps/demo-overlay/index.d.ts")).toBe(false)
  expect(eligible("examples-other/main.ts")).toBe(false)
  expect(eligible("tools/jev/main.ts")).toBe(false)
  expect(eligible("apps/client/.env")).toBe(false)
})

const requestBody = Schema.fromJsonString(
  Schema.Struct({
    input: Schema.String,
    model: Schema.String,
    questions: Schema.Array(
      Schema.Struct({
        type: Schema.String,
        name: Schema.String,
        instructions: Schema.String
      })
    )
  })
)

function provider(
  answers: ReadonlyArray<object>,
  aggregateOnly = false,
  tokens = 10000,
  respond?: (body: typeof requestBody.Type) => ReadonlyArray<object> | undefined
) {
  const http = HttpClient.make((request, url) =>
    Effect.gen(function*() {
      expect(url.href).toBe("https://api.openai.com/v1/decisions")
      expect(request.method).toBe("POST")
      expect(request.headers["authorization"]).toBe("Bearer offline-test")

      if (!Predicate.isTagged(request.body, "Uint8Array")) {
        return fail("Expected a JSON request body")
      }

      const body = yield* Schema.decodeEffect(requestBody)(
        new TextDecoder().decode(request.body.body)
      ).pipe(Effect.orDie)

      const reply = respond ? respond(body) : answers

      if (!reply || Text.startsWith(body.input, "File: packages/core/src/Unavailable.ts")) {
        return HttpClientResponse.fromWeb(
          request,
          Response.json(
            {
              error: {
                message: "offline-test",
                type: "invalid_request_error",
                code: "invalid_request_error"
              }
            },
            { status: 400 }
          )
        )
      }

      if (!respond) {
        expect(body.input).toContain("2| function second()")
        expect(body.input).not.toContain("offline-test")
        expect(body.model).toBe("gpt-6-luna")
        expect(body.questions).toHaveLength(batch.length)
        expect(body.questions.at(0)).toMatchObject({
          name: "q0",
          type: "predicate"
        })
        expect(body.questions.at(-1)?.instructions).toContain("2:1-2:30")
      }

      return HttpClientResponse.fromWeb(
        request,
        Response.json({
          id: "dec_offline",
          object: "decision",
          model: body.model,
          answers: reply,
          usage: {
            input_tokens: tokens,
            output_tokens: 0,
            total_tokens: tokens,
            input_tokens_details: {
              cached_tokens: 1000,
              cache_write_tokens: 3000,
              cache_write_tokens_details: aggregateOnly
                ? undefined
                : {
                  ttl_30m_tokens: 2000,
                  ttl_12h_tokens: 1000
                }
            }
          }
        })
      )
    })
  )

  return openAi(true).pipe(
    Layer.provide(Layer.succeed(HttpClient.HttpClient, http)),
    Layer.provide(
      ConfigProvider.layer(
        ConfigProvider.fromUnknown({ OPENAI_API_KEY: "offline-test" })
      )
    )
  )
}

const input = { path, text, questions: batch }

it("fails before sending a request when the API key is missing", () => {
  const http = HttpClient.make(() => fail("Unexpected request"))

  const model = openAi(true).pipe(
    Layer.provide(Layer.succeed(HttpClient.HttpClient, http)),
    Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({})))
  )

  return Effect.runPromise(
    Layer.build(model).pipe(
      Effect.scoped,
      Effect.flip,
      Effect.map((failure) => expect(failure.message).toContain("OPENAI_API_KEY"))
    )
  )
})

it("skips empty selections without sending or counting them as unpriced requests", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const skipped = {
        path: "apps/pds/test/Pds.test.ts",
        text,
        questions: []
      }

      const audit = yield* reviewAll([skipped, input])

      expect(audit.reports).toMatchObject([{ path }])
      expect(audit.unpriced).toBe(0)
      expect(audit.failures).toEqual([])
      expect(yield* reviewAll([skipped])).toMatchObject({
        reports: [],
        failures: [],
        incomplete: 0,
        unpriced: 0,
        estimatedUsd: 0
      })
    }).pipe(Effect.provide(provider([])))
  ))

it("prices aggregate cache writes at the default TTL", () =>
  Effect.runPromise(
    reviewAll([input]).pipe(
      Effect.map((audit) => {
        expect(audit.unpriced).toBe(0)

        return expect(audit.estimatedUsd).toBeCloseTo(0.000985, 8)
      }),
      Effect.provide(provider([], true))
    )
  ))

const largeTest = (count: number) => {
  const path = "packages/core/test/Example.test.ts"
  const text = Array.from({ length: count }, (_, i) => `// ${i} ${"x".repeat(33000)}`).join("\r\n")
  const lines = new Set([2])

  return { path, blob: "large", text, lines, questions: questions(path, text, lines) }
}

const answerAll = (body: typeof requestBody.Type) =>
  body.questions.map(({ name }) => ({ name, type: "predicate", probability: 1 }))

it("splits questions without repeating them and binds each part to its preview", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const file = { ...input, blob: "many", questions: Arr.take(Arr.flatten(Arr.replicate(batch, 18)), 401) }
      const plan = preview(file)
      expect(plan.requests).toBe(2)
      expect(plan.chunks?.map((c) => [c.part, c.selection.length])).toEqual([[1, 400], [2, 1]])
      const audit = yield* reviewAll([file], true)
      expect(audit).toMatchObject({ sent: 2, eligible: 1, incomplete: 0 })
      expect(audit.reports.map((r) => r.scores.length)).toEqual([400, 1])
      const cached = cacheEntries([file], audit.reports)
      expect(yield* reviewAll([file], true, cached)).toMatchObject({ cached: 2, sent: 0 })
    }).pipe(Effect.provide(provider([], false, 10000, answerAll)))
  ))

it("binds a compact approval ID to every question and range in a large preview", () => {
  const text = Array.from({ length: 320 }, (_, i) => `function operation${i}() { return ${i} }`).join("\n")
  const plan = preview({ path, text, blob: "example", questions: questions(path, text, "all") })
  const manifest = JSON.stringify([plan])
  const id = approvalId(manifest)

  expect(manifest.length).toBeGreaterThan(65535)
  expect(id).toMatch(/^sha256:[0-9a-f]{64}$/u)
  expect(approvalId(manifest.replace("\"part\":2", "\"part\":3"))).not.toBe(id)
  expect(approvalId(manifest.replace("mysterious-name", "comments"))).not.toBe(id)
})

it("keeps complete statements together and asks only about functions visible in each excerpt", () => {
  const text = [
    `const first = "${"a".repeat(35000)}"`,
    "function second() {",
    `  const name = "${"b".repeat(20000)}"`,
    `  return name + "${"c".repeat(20000)}"`,
    "}"
  ].join("\n")

  const lines = new Set([3])
  const parts = requests({ path, text, lines, questions: questions(path, text, lines) })

  expect(parts.map((r) => r.text).join("")).toBe(text)
  expect(parts.map((r) => r.chunk)).toEqual([{ first: 1, last: 1, part: 1 }, { first: 2, last: 5, part: 1 }])
  expect(parts[0]?.questions.every((q) => q.scope === "file" && q.line === undefined)).toBe(true)
  expect(parts[1]?.questions.some((q) => q.scope === "2:1-5:1" && q.line === 3)).toBe(true)
})

it("keeps a spanning function in every relevant section even with a function-only filter", () => {
  const text = ["function longName() {", ...Array.from({ length: 4 }, () => "// " + "x".repeat(34000)), "}"].join("\n")
  const rule = Option.some("anti-slop-martinfowler-jev/mysterious-name")
  const lines = new Set([2, 4])
  const selected = questions(path, text, lines, rule)
  const parts = requests({ path, text, lines, questions: selected })
  expect(parts.length).toBeGreaterThan(1)
  expect(parts.map((r) => r.text).join("")).toBe(text)
  expect(parts.every((r) => r.text.length <= 64000 && r.questions[0]?.scope === "1:1-6:1")).toBe(true)
  expect(parts.flatMap((r) => r.questions.map((q) => q.line)).filter(Boolean)).toEqual([2, 4])
})

it("numbers CRLF excerpts globally and caches only matching ranges without misplacing findings", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const file = largeTest(3)
      const audit = yield* reviewAll([file], true)
      expect(audit).toMatchObject({ sent: 3, eligible: 1, incomplete: 0, deferred: 0 })
      expect(audit.reports.map((r) => r.findings[0]?.line)).toEqual([undefined, 2, undefined])
      expect(audit.estimatedUsd).toBeCloseTo(3 * 0.00111, 8)
      const cached = cacheEntries([file], audit.reports)
      const moved = { ...file, lines: new Set([3]), questions: questions(file.path, file.text, new Set([3])) }
      const replay = yield* reviewAll([moved], true, cached.slice(1))
      expect(replay).toMatchObject({ sent: 1, cached: 2, incomplete: 0 })
      expect(replay.reports.map((r) => r.findings[0]?.line)).toEqual([undefined, undefined, 3])
    }).pipe(Effect.provide(provider([], false, 10000, (body) => {
      const line = body.input.split("\n")[1]
      expect(line).toMatch(/^[123]\| \/\//u)
      expect(body.input.split("\n")).toHaveLength(2)
      const number = Number(line?.[0])
      expect(line).toContain(`// ${number - 1} `)
      expect(body.questions[0]?.instructions).toContain(`lines ${number}-${number}`)

      return answerAll(body)
    })))
  ))

it("counts failed, unanswered and unsent chunks of one file as one incomplete file", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const file = largeTest(12)
      const audit = yield* reviewAll([file], true)
      expect(audit).toMatchObject({ eligible: 1, sent: 10, batches: 1, incomplete: 1, unpriced: 1, deferred: 2 })
      expect(audit.failedPaths).toEqual([`${file.path} (lines 2-2, part 1)`])
      expect(audit.unsentPaths).toHaveLength(2)
      expect(cacheEntries([file], audit.reports)).toHaveLength(8)
    }).pipe(Effect.provide(provider([], false, 10000, (body) => {
      if (body.input.includes("\n2| ")) return undefined

      if (body.input.includes("\n3| ")) return []

      return answerAll(body)
    })))
  ))

it("resumes at the first unsent range after the sixty-request cap", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const file = largeTest(61)
      const initial = yield* reviewAll([file], true)
      expect(initial).toMatchObject({ batches: 6, eligible: 1, sent: 60, deferred: 1, incomplete: 1 })
      const saved = cacheEntries([file], initial.reports)
      const resumed = yield* reviewAll([file], true, saved)
      expect(resumed).toMatchObject({ batches: 1, eligible: 1, sent: 1, cached: 60, deferred: 0, incomplete: 0 })
      expect(resumed.reports.at(-1)?.chunk?.first).toBe(61)
    }).pipe(Effect.provide(provider([], false, 10000, answerAll)))
  ))

it("batches the file once and includes exact cutoff hits with the correct severity", () => {
  const answers = Arr.map(batch, ({ rule }, index) => ({
    type: "predicate",
    name: `q${index}`,
    probability: index === 0 ||
        rule.advisory ||
        rule.id === "anti-slop-martinfowler-jev/lazy-element" ||
        index === batch.length - 1
      ? rule.cutoff
      : rule.cutoff - 0.01
  }))

  return Effect.runPromise(
    Effect.gen(function*() {
      const result = yield* review(input)

      expect(result.usage?.usd).toBeCloseTo(0.00111, 8)
      expect(result.findings).toMatchObject([
        {
          rule: "anti-slop-effect-jev/single-use-abstraction",
          severity: "error",
          scope: "file",
          line: 2
        },
        {
          rule: "anti-slop-effect-jev/prefer-effect-module",
          severity: "warning"
        },
        { rule: "anti-slop-effect-jev/service-argument", severity: "warning" },
        {
          rule: "anti-slop-effect-jev/repeated-layer-build",
          severity: "warning"
        },
        {
          rule: "anti-slop-martinfowler-jev/lazy-element",
          severity: "warning",
          scope: "file"
        },
        {
          rule: "anti-slop-martinfowler-jev/primitive-obsession",
          severity: "warning",
          scope: "2:1-2:30",
          line: 2
        }
      ])
    }).pipe(Effect.provide(provider(answers)))
  )
})

const remaining = Arr.map(Arr.drop(batch, 1), (_, index) => ({
  name: `q${index + 1}`,
  type: "predicate",
  probability: index === 0 ? 0.99 : 0.1
}))

it.each(
  [
    ["Missing", []],
    ["Refused", [{ name: "q0", type: "refusal" }]],
    ["Invalid", [{ name: "q0", type: "predicate", probability: 2 }]]
  ] as const
)("retains valid findings alongside a %s answer", (kind, answers) =>
  Effect.runPromise(
    Effect.gen(function*() {
      const audit = yield* reviewAll([input])
      expect(audit.incomplete).toBe(1)
      expect(audit.errors).toBe(true)
      expect(audit.reports[0]?.unanswered).toMatchObject([{ reason: kind }])
      expect(audit.reports[0]?.findings).toMatchObject([
        { rule: "anti-slop-effect-jev/error-as-value" }
      ])
    }).pipe(Effect.provide(provider([...answers, ...remaining])))
  ))

it("keeps completed files and redacts provider failures in a mixed batch", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const audit = yield* reviewAll([
        { ...input, path: "packages/core/src/Unavailable.ts" },
        input
      ])

      expect(audit.incomplete).toBe(1)
      expect(audit.unpriced).toBe(1)
      expect(audit.reports).toMatchObject([{ path, unanswered: [] }])
      expect(audit.failures[0]).toContain("Unavailable.ts")
      expect(audit.failures[0]).not.toContain("offline-test")
      expect(audit.estimatedUsd).toBeCloseTo(0.00111, 8)
    }).pipe(
      Effect.provide(
        provider([
          { name: "q0", type: "predicate", probability: 0 },
          ...remaining
        ])
      )
    )
  ))

it("distinguishes named Effect operations, untyped callbacks and commented bodies", () => {
  const code = [
    "const load = Effect.fn(\"load\")(function* (value: string) { return value })",
    "const save = Effect.fnUntraced(function* () { /* persist */ yield* write })",
    "items.map((value) => value.id)",
    "items.map((value: string) => value)"
  ]

  const scopes = (id: string) =>
    Arr.map(
      questions(
        path,
        Arr.join(code, "\n"),
        "all",
        Option.some("anti-slop-martinfowler-jev/" + id)
      ),
      (item) => Text.split(item.scope, ":")[0]
    )

  expect(scopes("mysterious-name")).toEqual(["1", "2"])
  expect(scopes("comments")).toEqual(["2"])
  expect(scopes("primitive-obsession")).toEqual(["1", "2", "4"])
  expect(scopes("feature-envy")).toEqual(["1", "2", "3", "4"])
})

const calibrationRules = (expected: boolean) =>
  Arr.flatMap(calibration, (sample) =>
    sample.expected === expected
      ? Arr.map(sample.questions, (item) => item.rule.id)
      : [])

it("pairs every calibration rule with a violation and a counterexample", () => {
  expect(calibration).toHaveLength(10)
  expect(Arr.every(calibration, (sample) => sample.questions.length > 0)).toBe(
    true
  )
  expect(new Set(calibrationRules(true)).size).toBe(6)
  expect(calibrationRules(true)).toEqual(calibrationRules(false))
})

it("asks about an inner comment only once", () => {
  const code = "function outer() { return items.map(item => { /* transform */ return item.id }) }"

  const comments = questions(
    path,
    code,
    "all",
    Option.some("anti-slop-martinfowler-jev/comments")
  )

  expect(comments).toHaveLength(1)
  expect(comments[0]?.scope).toBe("1:37-1:78")
})

it("distinguishes comment trivia from URL and template literal contents", () => {
  const code = [
    "function url() { return \"https://example.org\" }",
    "function pattern() { return `/* text only */` }",
    "function increment(n: number) { return n + 1 // add one",
    "}"
  ]

  const selected = questions(
    path,
    Arr.join(code, "\n"),
    "all",
    Option.some("anti-slop-martinfowler-jev/comments")
  )

  expect(selected).toHaveLength(1)
  expect(selected[0]?.scope).toBe("3:1-4:1")
})

it("keeps the benchmark blind and gives every rule a uniquely scoped pair", () => {
  const batches = Arr.map(benchmarkIds, benchmark)
  const examples = Arr.flatten(batches)

  const labels = (expected: boolean) =>
    Arr.flatMap(examples, (sample) => sample.expected === expected ? sample.targets : [])

  for (const group of batches) expect(group.length).toBeLessThanOrEqual(10)
  expect(new Set(Arr.map(examples, (sample) => sample.path)).size).toBe(
    examples.length
  )
  expect(labels(true)).toEqual(labels(false))
  expect(new Set(labels(true))).toEqual(
    new Set(Arr.map([...sourceRules, ...tests, ...fowler], (rule) => rule.id))
  )

  for (const sample of examples) {
    expect(sample.path).toMatch(/^Sample\d+(?:\.test)?\.ts$/u)
    expect(
      Arr.filter(sample.questions, (q) => q.rule.id === sample.targets[0])
    ).toHaveLength(1)
    expect(sample.questions).toEqual(
      questions(sample.path, sample.text, "all")
    )
  }
})

it("scores only labeled questions and separates incomplete reviews from misses", () => {
  const labels = [
    { path: "one", expected: true, targets: ["caught", "miss", "refused"] },
    { path: "two", expected: false, targets: ["clear", "noise"] },
    { path: "missing", expected: false, targets: ["clear"] }
  ]

  const result = accuracy(labels, [
    {
      path: "one",
      scores: [
        { rule: "caught", cutoff: 0.7, probability: 0.7 },
        { rule: "miss", cutoff: 0.75, probability: 0.74 },
        { rule: "other", cutoff: 0.7, probability: 1 },
        { rule: "refused", cutoff: 0.7 }
      ]
    },
    {
      path: "two",
      scores: [
        { rule: "clear", cutoff: 0.7, probability: 0 },
        { rule: "noise", cutoff: 0.7, probability: 0.8 }
      ]
    }
  ])

  expect(result).toMatchObject({
    tp: 1,
    tn: 1,
    fp: 1,
    fn: 1,
    unanswered: 2,
    accuracy: 0.5,
    precision: 0.5,
    recall: 0.5
  })
  expect(Arr.map(result.mismatches, (row) => row.rule)).toEqual([
    "miss",
    "refused",
    "noise",
    "clear"
  ])
  expect(accuracy(labels, []).accuracy).toBeUndefined()
})

it("distinguishes callback bindings from methods and named Effect generators", () => {
  const source = [
    "const send = (message: Message) => queue.send(message)",
    "const api = { close() { return queue.close() } }",
    "const read = Effect.fn(\"read\")(function* () { return yield* queue.take })",
    "const ops = { verify: Effect.fn(\"verify\")(function* () { return true }) }",
    "class Api { write = Effect.fnUntraced(function* () { return true }) }"
  ]

  const selected = questions(
    path,
    Arr.join(source, "\n"),
    "all",
    Option.some("anti-slop-martinfowler-jev/mysterious-name")
  )

  expect(Arr.map(selected, (item) => item.kind)).toEqual([
    "ArrowFunction",
    "MethodDeclaration",
    "function",
    "function",
    "function"
  ])
})

it("selects multiline operations when just the binding or wrapper changes", () => {
  const source = [
    "const ops = {",
    "  protect:",
    "    Effect.fn(\"protect\")(",
    "      function* () { return true },",
    "      (effect) => Effect.ignore(effect)",
    "    ),",
    "  other: () => false",
    "}"
  ]

  const select = (line: number) =>
    questions(
      path,
      Arr.join(source, "\n"),
      new Set([line]),
      Option.some("anti-slop-martinfowler-jev/mysterious-name")
    )

  const [question] = select(4)

  if (!question) fail("Missing selected function")
  expect(select(4)).toHaveLength(1)
  expect(select(2)).toEqual([{ ...question, line: 2 }])
  expect(select(3)).toEqual([{ ...question, line: 3 }])
  expect(select(5)).toEqual([])
  expect(select(1)).toEqual([])
})

const paid = provider([
  { name: "q0", type: "predicate", probability: 0 },
  ...remaining
])

it("reviews multiple batches and accounts for a partial last batch", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const audit = yield* reviewAll(Arr.replicate(input, 21), true)
      expect(audit).toMatchObject({
        batches: 3,
        eligible: 21,
        deferred: 0,
        incomplete: 0
      })
      expect(audit.reports).toHaveLength(21)
      expect(audit.estimatedUsd).toBeCloseTo(21 * 0.00111, 8)
    }).pipe(Effect.provide(paid))
  ))

it("reports the unreviewed tail when a batch cannot be priced", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const unavailable = {
        ...input,
        path: "packages/core/src/Unavailable.ts"
      }

      const audit = yield* reviewAll(
        [unavailable, ...Arr.replicate(input, 9), { ...input, path: "later.ts" }, { ...input, path: "last.ts" }],
        true
      )

      expect(audit).toMatchObject({
        batches: 1,
        eligible: 12,
        deferred: 2,
        failedPaths: [unavailable.path],
        unsentPaths: ["later.ts", "last.ts"],
        incomplete: 3,
        unpriced: 1
      })
      expect(audit.reports).toHaveLength(9)
    }).pipe(Effect.provide(paid))
  ))

it("stops at sixty automatic requests without treating skipped files as clean", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const audit = yield* reviewAll(Arr.replicate(input, 61), true)
      expect(audit).toMatchObject({
        batches: 6,
        eligible: 61,
        unsentPaths: [path],
        failedPaths: [],
        deferred: 1,
        incomplete: 1
      })
      expect(audit.reports).toHaveLength(60)
    }).pipe(Effect.provide(paid))
  ))

it("stops at exactly 25 cents after fifty half-cent requests", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const audit = yield* reviewAll(Arr.replicate(input, 60), true)
      expect(audit).toMatchObject({
        batches: 5,
        estimatedUsd: 0.25,
        unsentPaths: Arr.replicate(path, 10),
        deferred: 10,
        incomplete: 10
      })
      expect(audit.reports).toHaveLength(50)
    }).pipe(
      Effect.provide(
        provider(
          [{ name: "q0", type: "predicate", probability: 0 }, ...remaining],
          false,
          48900
        )
      )
    )
  ))

it("checks the measured spend before starting another batch", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const audit = yield* reviewAll(Arr.replicate(input, 12), true)
      expect(audit.estimatedUsd).toBeGreaterThan(0.25)
      expect(audit).toMatchObject({ batches: 1, deferred: 2, incomplete: 2 })
    }).pipe(
      Effect.provide(
        provider(
          [{ name: "q0", type: "predicate", probability: 0 }, ...remaining],
          false,
          260000
        )
      )
    )
  ))

it("anchors a function to a changed body line while keeping file findings distinct", () => {
  const code = "const label = 1\nfunction read() {\n  return label\n}"
  const selected = questions(path, code, new Set([1, 3]))
  expect(selected).toContainEqual(
    expect.objectContaining({ scope: "file", line: 1 })
  )
  expect(selected).toContainEqual(
    expect.objectContaining({ scope: "2:1-4:1", line: 3 })
  )
})

it("reuses only complete matches and reanchors findings without charging twice", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const file = { ...input, blob: "version-1" }
      const initial = yield* reviewAll([file], true)
      const saved = cacheEntries([file], initial.reports)

      const moved = {
        ...file,
        questions: Arr.map(batch, (q) => ({ ...q, line: 3 }))
      }

      const replay = yield* reviewAll([moved], true, saved)
      expect(replay).toMatchObject({
        cached: 1,
        batches: 0,
        estimatedUsd: 0,
        unpriced: 0,
        errors: true
      })
      expect(replay.reports[0]?.findings).toMatchObject([{ line: 3 }])
      expect(replay.reports[0]?.inputTokens).toBe(0)

      const changes = [
        { ...file, blob: "version-2" },
        { ...file, path: "apps/pds/src/Other.ts" },
        {
          ...file,
          questions: Arr.map(batch, (q) => ({
            ...q,
            rule: { ...q.rule, question: "Changed" }
          }))
        }
      ]

      const fresh = yield* reviewAll(changes, true, saved)
      expect(fresh.cached).toBe(0)
      expect(fresh.estimatedUsd).toBeGreaterThan(0)

      const otherModel = Arr.map(saved, (entry) => ({
        ...entry,
        model: "different"
      }))

      expect((yield* reviewAll([file], true, otherModel)).cached).toBe(0)
    }).pipe(Effect.provide(paid))
  ))

it("never reuses partially answered files", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const files = [{ ...input, blob: "version-1" }]
      const initial = yield* reviewAll(files, true)
      expect(cacheEntries(files, initial.reports)).toEqual([])
    }).pipe(Effect.provide(provider(remaining)))
  ))

it("keeps fresh and cached reports in selection order before limiting comments", () =>
  Effect.runPromise(
    Effect.gen(function*() {
      const cached = { ...input, blob: "unchanged" }
      const first = { ...input, path: "apps/pds/src/First.ts", blob: "new" }
      const initial = yield* reviewAll([cached], true)
      const saved = cacheEntries([cached], initial.reports)
      const replay = yield* reviewAll([first, cached], true, saved)
      expect(replay.cached).toBe(1)
      expect(Arr.map(replay.reports, (report) => report.path)).toEqual([
        first.path,
        cached.path
      ])
    }).pipe(Effect.provide(paid))
  ))

it("excludes nested bodies from the outer function's inline anchors", () => {
  const source = [
    "function outer() {",
    "  const x = 1",
    "  list.map((value = () => {",
    "    return 42",
    "  }) => {",
    "    return x",
    "  })",
    "  return x",
    "}"
  ]

  const selected = questions(
    path,
    Arr.join(source, "\n"),
    new Set([2, 4, 6, 8]),
    Option.some("anti-slop-martinfowler-jev/mysterious-name")
  )

  expect(selected).toMatchObject([
    {
      scope: "1:1-9:1",
      line: 2,
      nested: [
        [3, 5, 26, 3],
        [5, 7, 8, 3]
      ]
    }
  ])
})

it("defers a single overlong line without losing other eligible files", () =>
  Effect.runPromise(
    reviewAll([{ ...input, path: "large.ts", text: "a".repeat(64001) }, input], true).pipe(
      Effect.map((audit) => {
        expect(audit).toMatchObject({
          eligible: 2,
          deferred: 1,
          oversizedPaths: ["large.ts"],
          unsentPaths: [],
          batches: 1
        })
        expect(audit.reports.map((r) => r.path)).toEqual([path])
      }),
      Effect.provide(provider([]))
    )
  ))

it("only asks the VFS questions for relevant changes", () => {
  const ids = (source: string) => questions(path, source, "all").map((q) => q.rule.id)
  expect(ids("commit(candidate)")).toContain("vfs/rejected-mutation")
  expect(ids("BytePath.toBytes(name)")).toContain("vfs/byte-path")
  expect(ids("const key = Hex.encode(bytes)")).toContain("vfs/byte-path")
  expect(ids("const key = Hex.encode; const index = new Map(base.map(entry => [key(entry.path), entry]))"))
    .toContain("vfs/byte-path")
  expect(ids("Hex.encodeText(name)")).not.toContain("vfs/byte-path")
  expect(ids("const x = 1")).not.toContain("vfs/byte-path")
})
