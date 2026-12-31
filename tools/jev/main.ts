import { BunRuntime, BunServices } from "@effect/platform-bun"
import { Array as Arr, Console, Effect, FileSystem, Layer, Option, Path, Schema, Stream, String as Text } from "effect"
import { Command, Flag } from "effect/cli"
import { FetchHttpClient } from "effect/http"
import { ChildProcess, ChildProcessSpawner } from "effect/process"
import { type ChangedLines, parseDiff } from "../oxlint/anti-slop/modes/changed.ts"
import { accuracy, benchmark, benchmarkIds, calibration, type Labeled } from "./Calibration.ts"
import {
  approvalId,
  Cache,
  cacheEntries,
  eligible,
  openAi,
  preview,
  questions,
  type Review,
  reviewAll,
  ReviewFailure,
  reviewRoots
} from "./Review.ts"
import { fowler, source, tests } from "./Rules.ts"

const git = Effect.fn("Jev.git")(function*(args: ReadonlyArray<string>) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner

  const child = yield* spawner.spawn(
    ChildProcess.make("git", args, {
      stderr: "inherit",
      forceKillAfter: "3 seconds"
    })
  )

  const output = yield* child.stdout.pipe(Stream.decodeText(), Stream.mkString)

  if ((yield* child.exitCode) !== 0) {
    return yield* new ReviewFailure({
      code: "git",
      message: "Git could not select the review inputs."
    })
  }

  return output
}, Effect.scoped)

const changed = Effect.fn("Jev.changed")(function*(
  base: string,
  head: Option.Option<string>
) {
  const ref = yield* git([
    "merge-base",
    "--",
    base,
    Option.getOrElse(head, () => "HEAD")
  ])

  const diff = yield* git([
    "-c",
    "core.quotePath=false",
    "diff",
    "-U0",
    "--no-color",
    "--no-ext-diff",
    "--no-textconv",
    "--no-renames",
    "--src-prefix=a/",
    "--dst-prefix=b/",
    Text.trim(ref),
    ...Option.toArray(head),
    "--",
    ...reviewRoots
  ])

  return Arr.filter(
    Arr.fromIterable(parseDiff(diff)),
    ([path, lines]) => eligible(path) && lines.size > 0
  )
})

const single = Effect.fn("Jev.single")(function*(path: string) {
  const files = yield* git([
    "--literal-pathspecs",
    "ls-files",
    "--cached",
    "--others",
    "--exclude-standard",
    "-z",
    "--",
    path
  ])

  if (!eligible(path) || files !== path + "\0") {
    return yield* new ReviewFailure({
      message: "Choose one non-ignored repository-relative TypeScript source or test file."
    })
  }

  return [path, "all"] as const
})

const wholeFiles = Effect.fn("Jev.wholeFiles")(function*(
  file: ReadonlyArray<string>
) {
  const paths = Arr.dedupe(file)

  if (paths.length > 10) {
    return yield* new ReviewFailure({
      message: "Choose at most ten distinct files."
    })
  }

  return yield* Effect.forEach(paths, single)
})

const localSource = Effect.fn("Jev.localSource")(function*(path: string) {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* Path.Path
  const root = yield* fs.realPath(".")
  const actual = yield* fs.realPath(path)

  if (
    actual !== paths.join(root, path) ||
    (yield* fs.stat(path)).type !== "File"
  ) {
    return yield* new ReviewFailure({
      message: "Expected a regular file without symlinks: " + path
    })
  }

  return yield* fs.readFileString(path)
})

// Read data from the approved tree without checking out or running PR code.
const committedSource = Effect.fn("Jev.committedSource")(function*(
  head: string,
  path: string
) {
  const entry = yield* git([
    "--literal-pathspecs",
    "ls-tree",
    "--format=%(objectmode) %(objectname)",
    head,
    "--",
    path
  ])

  const blob = /^100(?:644|755) ([a-f0-9]{40})\n$/u.exec(entry)?.[1]

  if (!blob) {
    return yield* new ReviewFailure({
      code: "blob",
      message: "Expected a regular Git file: " + path
    })
  }

  return { blob, text: yield* git(["cat-file", "blob", blob]) }
})

const planReview = Effect.fn("Jev.planReview")(function*(
  [path, lines]: readonly [string, ChangedLines],
  rule: Option.Option<string>,
  head: Option.Option<string>
) {
  const { text, blob } = Option.isSome(head)
    ? yield* committedSource(head.value, path)
    : { text: yield* localSource(path), blob: "" }

  const batch = questions(path, text, lines, rule)

  return { path, text, blob, lines, questions: batch }
})

const scores = Schema.fromJsonString(Cache)

const readCache = Effect.fnUntraced(
  function*(path: string) {
    const fs = yield* FileSystem.FileSystem

    if (!(yield* fs.exists(path))) return []

    return yield* fs
      .readFileString(path)
      .pipe(Effect.flatMap(Schema.decodeEffect(scores)))
  },
  Effect.catch(() => Console.warn("JEV cache unavailable. Reviewing fresh.").pipe(Effect.as([])))
)

const writeCache = Effect.fnUntraced(
  function*(path: string, data: Cache) {
    const fs = yield* FileSystem.FileSystem
    yield* fs.writeFileString(path, yield* Schema.encodeEffect(scores)(data))
  },
  Effect.catch(() => Console.warn("JEV could not save reusable scores."))
)

const send = Effect.fn("Jev.send")(function*(
  files: ReadonlyArray<Review | (Review & Labeled)>,
  json: boolean,
  options: {
    readonly automatic: boolean
    readonly cache: Option.Option<string>
  } = { automatic: false, cache: Option.none() }
) {
  const saved = Option.isSome(options.cache)
    ? yield* readCache(options.cache.value)
    : []

  const audit = yield* reviewAll(files, options.automatic, saved)

  if (Option.isSome(options.cache)) {
    yield* writeCache(options.cache.value, cacheEntries(files, audit.reports))
  }

  const samples = Arr.filter(files, (item) => "targets" in item)
  const metrics = samples.length ? accuracy(samples, audit.reports) : undefined

  const mismatches = Arr.dedupe(
    Arr.map(metrics?.mismatches ?? [], (item) => item.path)
  )

  if (json) {
    const output = yield* Schema.encodeEffect(
      Schema.fromJsonString(Schema.Unknown)
    )({ ...audit, metrics, mismatches })

    yield* Console.log(output)
  } else {
    const lines = Arr.flatMap(audit.reports, (report) => [
      ...(report.chunk
        ? [`${report.path} lines ${report.chunk.first}-${report.chunk.last} part ${report.chunk.part}`]
        : []),
      ...Arr.map(
        report.findings,
        (item) => `${report.path}:${item.scope} ${item.severity} ${item.rule} (${item.probability}) ${item.message}`
      ),
      ...Arr.map(
        report.unanswered,
        (item) => `${report.path}:${item.scope} unanswered ${item.rule} (${item.reason})`
      ),
      `${report.path}: ${report.scores.length - report.unanswered.length}/${report.scores.length} answered · ${
        report.inputTokens ?? "?"
      } input tokens · ${report.usage ? "$" + report.usage.usd.toFixed(6) : "cost unknown"}`
    ])

    yield* Console.log(Arr.join([
      ...lines,
      ...audit.failures,
      ...Arr.map(audit.oversizedPaths, (path) => `${path}: deferred (overlong line)`),
      ...Arr.map(audit.unsentPaths, (path) => `${path}: deferred (request budget)`)
    ], "\n"))

    yield* Console.log(
      `Files: ${files.length} · Requests: ${audit.sent} · Incomplete: ${audit.incomplete} · Estimated USD: ${
        audit.estimatedUsd.toFixed(6)
      } (${audit.unpriced} unpriced)`
    )
  }

  if (metrics && !json) {
    yield* Console.log(
      `Labeled targets: ${metrics.tp} TP, ${metrics.tn} TN, ${metrics.fp} FP, ${metrics.fn} FN, ${metrics.unanswered} unanswered`
    )
  }

  if (mismatches.length) {
    return yield* new ReviewFailure({
      message: "Unexpected calibration results for " + Arr.join(mismatches, ", ")
    })
  }

  if (audit.incomplete || (!metrics && audit.errors)) {
    return yield* new ReviewFailure({
      message: audit.incomplete
        ? "JEV review incomplete."
        : "Review the Effect findings above."
    })
  }

  return yield* Effect.void
})

const runExamples = Effect.fn("Jev.runExamples")(function*(
  batch: Option.Option<string>,
  live: boolean,
  json: boolean
) {
  const examples = Option.isSome(batch) ? benchmark(batch.value) : calibration

  if (!live) {
    return yield* Console.log(
      `Preview only. Add --send to review ${examples.length} synthetic examples.`
    )
  }

  return yield* send(examples, json)
})

const selectFiles = Effect.fn("Jev.selectFiles")(function*(
  file: ReadonlyArray<string>,
  base: Option.Option<string>,
  head: Option.Option<string>,
  rule: Option.Option<string>
) {
  if (file.length && Option.isSome(base)) {
    return yield* new ReviewFailure({
      message: "Use either --file or --base."
    })
  }

  const targets = file.length
    ? yield* wholeFiles(file)
    : yield* changed(
      Option.getOrElse(base, () => "HEAD"),
      head
    )

  const plans = yield* Effect.forEach(targets, (target) => planReview(target, rule, head))

  return Arr.filter(plans, (item) => item.questions.length > 0)
})

const overLimit = (committed: boolean) =>
  committed
    ? "Over the 10-file limit. Reduce the PR to at most ten eligible files and preview the new revision before dispatch."
    : "Over the 10-file limit. Narrow the selection with --file or --rule."

const runReview = Effect.fn("Jev.runReview")(function*(
  files: ReadonlyArray<Review>,
  {
    live,
    json,
    committed,
    cache,
    automatic
  }: {
    readonly live: boolean
    readonly json: boolean
    readonly committed: boolean
    readonly cache: Option.Option<string>
    readonly automatic: boolean
  }
) {
  if (!files.length && !(live && json)) {
    return yield* Console.log("No matching JEV questions. Check the rule and file selection.")
  }

  if (!live || !json) {
    const plans = Arr.map(files, preview)
    let count = 0
    let total = 0
    let deferred = 0

    for (const plan of plans) {
      if (plan.deferred) {
        deferred++
        yield* Console.log(`${plan.path}: deferred (a line exceeds 64,000 characters)`)
        continue
      }

      count += plan.requests
      total += plan.questions
      const lines = [`${plan.path}: ${plan.questions} questions in ${plan.requests} request(s)`]

      for (const part of plan.chunks ?? [plan]) {
        if ("first" in part) lines.push(`  Lines ${part.first}-${part.last}, part ${part.part}`)

        for (const { rule, scope } of part.selection) lines.push(`  ${rule} @ ${scope}`)
      }

      yield* Console.log(Arr.join(lines, "\n"))
    }

    yield* Console.log(`Planned requests: ${count} · Deferred files: ${deferred} · Questions: ${total}`)

    if (count > 10) yield* Console.log("Up to 60 fresh requests, subject to the batch budget.")
  }

  if (!live && !automatic && files.length > 10) {
    return yield* Console.log(overLimit(committed))
  }

  if (!live) {
    return yield* Console.log(
      committed
        ? "Preview only. Run with --json and pass the reviewed manifest to --approved with --send."
        : "Preview only. Add --send to call OpenAI."
    )
  }

  if (!automatic && files.length > 10) {
    return yield* new ReviewFailure({
      code: "limit",
      message: overLimit(committed)
    })
  }

  return yield* send(files, json, { automatic, cache })
})

const encodeManifest = (files: ReadonlyArray<Review>) =>
  Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown))(
    Arr.map(files, preview)
  )

const readApproval = Effect.fnUntraced(function*(
  approved: Option.Option<string>,
  automatic: boolean
) {
  const value = Option.getOrElse(approved, () => "")

  if (!automatic || !Text.startsWith(value, "@")) return value

  const fs = yield* FileSystem.FileSystem
  const contents = yield* fs.readFileString(Text.slice(value, 1))

  return Text.replace(contents, /\n$/u, "")
})

const command = Command.make(
  "lint:jev",
  {
    automatic: Flag.Boolean("automatic").pipe(
      Flag.withDefault(false),
      Flag.withDescription(
        "Batch a committed JSON review with the automatic review budget."
      )
    ),
    cache: Flag.String("cache").pipe(
      Flag.withDescription("Trusted local score cache for automatic reviews."),
      Flag.optional
    ),
    approved: Flag.String("approved").pipe(
      Flag.withDescription(
        "Exact JSON preview or its sha256: ID for --head with --send. Automatic runs also accept @file."
      ),
      Flag.optional
    ),
    batch: Flag.Literals("benchmark", benchmarkIds).pipe(
      Flag.withDescription(
        "Run up to five labeled pairs with all applicable questions."
      ),
      Flag.optional
    ),
    calibrate: Flag.Boolean("calibrate").pipe(
      Flag.withDefault(false),
      Flag.withDescription(
        "Check ten labeled synthetic examples in isolation."
      )
    ),
    base: Flag.String("base").pipe(
      Flag.withDescription(
        "Git ref to compare with the working tree or --head (default HEAD)."
      ),
      Flag.optional
    ),
    head: Flag.String("head").pipe(
      Flag.withDescription(
        "Review a committed snapshot by full SHA. Requires --base."
      ),
      Flag.optional
    ),
    file: Flag.String("file").pipe(
      Flag.withDescription(
        "Review whole files, including untracked files. Select up to ten distinct paths."
      ),
      Flag.atLeast(0)
    ),
    json: Flag.Boolean("json").pipe(
      Flag.withDefault(false),
      Flag.withDescription(
        "Print live results or the committed preview manifest as JSON."
      )
    ),
    rule: Flag.Literals(
      "rule",
      Arr.map([...source, ...tests, ...fowler], (rule) => rule.id)
    ).pipe(
      Flag.withDescription("Limit review to a single rule ID."),
      Flag.optional
    ),
    send: Flag.Boolean("send").pipe(
      Flag.withDefault(false),
      Flag.withDescription(
        "Send the selected source to OpenAI. Paid API requests."
      )
    )
  },
  Effect.fnUntraced(function*({
    approved,
    cache,
    automatic,
    base,
    head,
    file,
    rule,
    json,
    calibrate,
    batch,
    send: live
  }) {
    if (
      Option.isSome(head) &&
      (Option.isNone(base) || !/^[0-9a-f]{40}$/u.test(head.value))
    ) {
      return yield* new ReviewFailure({
        message: "Use --head with a full commit SHA and --base."
      })
    }

    if (automatic && (Option.isNone(head) || !json || Option.isSome(rule))) {
      return yield* new ReviewFailure({
        message: "Use --automatic only for a full --head --json review."
      })
    }

    if (Option.isSome(cache) && (!automatic || !live)) {
      return yield* new ReviewFailure({
        message: "Use --cache only with --automatic --send."
      })
    }

    if (Option.isSome(approved) && (!live || Option.isNone(head))) {
      return yield* new ReviewFailure({
        message: "Use --approved only with --head and --send."
      })
    }

    if (calibrate || Option.isSome(batch)) {
      if (
        (calibrate && Option.isSome(batch)) ||
        file.length ||
        Option.isSome(base) ||
        Option.isSome(rule)
      ) {
        return yield* new ReviewFailure({
          message: "Choose either --calibrate or --benchmark without a file, base or rule."
        })
      }

      return yield* runExamples(batch, live, json)
    }

    const files = yield* selectFiles(file, base, head, rule)

    if (Option.isSome(head) && (json || live)) {
      const manifest = yield* encodeManifest(files)

      if (!live) {
        if (!automatic && files.length > 10) {
          yield* Console.warn(overLimit(true))
        }

        if (!automatic) yield* Console.error(`Approval ID for this preview: ${approvalId(manifest)}`)

        return yield* Console.log(manifest)
      }

      const approval = yield* readApproval(approved, automatic)

      if (approval !== manifest && approval !== approvalId(manifest)) {
        return yield* new ReviewFailure({
          code: "manifest",
          message: "Use --approved with the exact --head --json preview or its approval ID. Review the selection again."
        })
      }
    }

    return yield* runReview(files, {
      live,
      json,
      committed: Option.isSome(head),
      cache,
      automatic
    })
  })
)

BunRuntime.runMain(
  command.pipe(
    Command.provide(({ send: live }) => openAi(live).pipe(Layer.provide(FetchHttpClient.layer))),
    Command.run({ version: "1.0.0" }),
    Effect.provide(BunServices.layer)
  )
)
