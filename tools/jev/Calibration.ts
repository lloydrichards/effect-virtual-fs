import { Array as Arr, Number as Num, Option } from "effect"
import paired from "./benchmark.json"
import { questions } from "./Review.ts"

// Labels stay local. Each rule gets a violation and a legitimate near miss.
const pairs = [
  {
    ids: ["anti-slop-effect-jev/swallow-without-capture"],
    examples: [
      "export const serve = (operation) => operation.pipe(Effect.catchDefect(() => Effect.succeed(\"InternalServerError\")))",
      "export const serve = (operation) => operation.pipe(Effect.catchDefect(cause => Effect.logError(\"Handler defect\", cause).pipe(Effect.as(\"InternalServerError\"))))"
    ]
  },
  {
    ids: ["anti-slop-effect-jev/error-as-value"],
    examples: [
      "export const save = (valid) => valid ? Effect.void : Effect.succeed({ ok: false, error: \"Invalid record\" })",
      "export const save = (valid) => valid ? Effect.void : Effect.fail(new InvalidRecord())"
    ]
  },
  {
    ids: ["anti-slop-martinfowler-jev/primitive-obsession"],
    examples: [
      "export function canWrite(user: User, createOnly: boolean) { return user.write || (createOnly && user.create) }\ncanWrite(user, true)",
      "export function parseHandle(input: string) { return Schema.decodeUnknownEffect(Handle)(input) }"
    ]
  },
  {
    ids: [
      "anti-slop-martinfowler-jev/mysterious-name",
      "anti-slop-martinfowler-jev/comments"
    ],
    examples: [
      "export const formatPost = Effect.fn(\"formatPost\")(function* (post: Post) { /* Delete the post */ yield* db.delete(post.id); /* Notify the subscribers */ yield* notifySubscribers(post); return post.title.trim() })",
      "export const deletePostAndNotify = Effect.fn(\"deletePostAndNotify\")(function* (post: Post) { /* Subscribers immediately read the database, so deletion must commit first. */ yield* db.delete(post.id); yield* notifySubscribers(post); return post.title.trim() })"
    ]
  },
  {
    ids: ["anti-slop-effect-jev/test-cannot-fail"],
    examples: [
      "it(\"persists the post\", () => { const post = { title: \"Hello\" }; expect(post.title).toBe(\"Hello\") })",
      "it(\"persists the post\", () => { save({ title: \"Hello\" }); expect(readSavedPost().title).toBe(\"Hello\") })"
    ]
  }
] as const

export const calibration = Arr.flatMap(pairs, ({ ids, examples }, index) =>
  Arr.map(examples, (text, variant) => {
    const path = `example-${index * 2 + variant}${ids[0] === "anti-slop-effect-jev/test-cannot-fail" ? ".test" : ""}.ts`

    return {
      path,
      text,
      questions: Arr.flatMap(ids, (id) => questions(path, text, "all", Option.some(id))),
      targets: ids,
      expected: variant === 0
    }
  }))

const batches = Arr.chunksOf(paired, 5)

export const benchmarkIds = Arr.map(batches, (_, index) => String(index + 1))

// Keep the original blind paths and send every applicable question. Only
// the designated rule has a label, even when another rule also fires.
export function benchmark(batch: string) {
  return Arr.flatMap(
    batches[Number(batch) - 1] ?? [],
    ({ rule, samples }) =>
      Arr.map(samples, ({ path, text, expected }) => ({
        path,
        text,
        expected,
        targets: [rule],
        questions: questions(path, text, "all")
      }))
  )
}

export interface Labeled {
  readonly path: string
  readonly expected: boolean
  readonly targets: ReadonlyArray<string>
}

interface Scored {
  readonly path: string
  readonly scores: ReadonlyArray<{
    readonly rule: string
    readonly cutoff: number
    readonly probability?: number
  }>
}

const ratio = (n: number, total: number) => Option.getOrUndefined(Num.divide(n, total))

export function accuracy(
  samples: ReadonlyArray<Labeled>,
  reports: ReadonlyArray<Scored>
) {
  const results = Arr.flatMap(samples, (sample) => {
    const report = Arr.findFirst(reports, (item) => item.path === sample.path)

    return Arr.map(sample.targets, (rule) => {
      const matches = Option.isSome(report)
        ? Arr.filter(report.value.scores, (score) => score.rule === rule)
        : []

      const score = matches[0]

      if (matches.length !== 1 || score?.probability === undefined) {
        return { path: sample.path, rule, outcome: "unanswered" }
      }

      const hit = score.probability >= score.cutoff
      const outcome = (hit === sample.expected ? "T" : "F") + (hit ? "P" : "N")

      return { path: sample.path, rule, outcome }
    })
  })

  const count = (key: string) => Arr.filter(results, (result) => result.outcome === key).length

  const tp = count("TP")
  const tn = count("TN")
  const fp = count("FP")
  const fn = count("FN")

  return {
    tp,
    tn,
    fp,
    fn,
    unanswered: count("unanswered"),
    accuracy: ratio(tp + tn, tp + tn + fp + fn),
    precision: ratio(tp, tp + fp),
    recall: ratio(tp, tp + fn),
    mismatches: Arr.filter(
      results,
      (result) => result.outcome !== "TP" && result.outcome !== "TN"
    )
  }
}
