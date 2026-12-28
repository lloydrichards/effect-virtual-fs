// Adapted from K-Mistele/anti-slop at 82550e3. See UPSTREAM.md and LICENSE in ../oxlint/anti-slop/.
export interface Rule {
  readonly id: string
  readonly target: "file" | "function"
  readonly question: string
  readonly cutoff: number
  readonly message: string
  readonly advisory?: boolean
}

export const source: ReadonlyArray<Rule> = [
  {
    id: "vfs/rejected-mutation",
    target: "file",
    advisory: true,
    cutoff: 0.8,
    question:
      "Does a failed or rejected filesystem mutation leave visible state, advance a revision or publish watch events before the commit succeeds? Require a concrete path to rejection. Exclude staged private copies, rollback, intentional freezing after ambiguous storage failures and cleanup.",
    message: "Check the rejected path and assert that observable data, revision and watch events stay unchanged."
  },
  {
    id: "vfs/byte-path",
    target: "file",
    advisory: true,
    cutoff: 0.8,
    question:
      "Does a filesystem operation decode arbitrary filename bytes to text and reuse the lossy string for lookup, comparison or storage? Exclude display, validated UTF-8 inputs and explicit string-only adapters.",
    message: "Keep byte paths intact through identity and lookup. Exercise a filename with invalid UTF-8."
  },
  {
    id: "anti-slop-effect-jev/single-use-abstraction",
    target: "file",
    question:
      "Look for a private wrapper used once, including a function that just packs a few properties into a new object. Ignore exported declarations, declarations that contain real logic such as branching, validation, decoding, error mapping, or I/O, and names for a domain concept that is also used on its own as a parameter, return, or stored type. Does this file declare a non-exported type, interface, schema fragment, shared-fields object spread into other objects or schemas, or helper function whose only job is to regroup, rename, or forward fields or arguments, so that writing its contents inline where it is used would be at least as clear?",
    cutoff: 0.75,
    message: "Inline one-use declarations that only rename or forward values."
  },
  {
    id: "anti-slop-effect-jev/error-as-value",
    target: "file",
    question:
      "Ignore absence that is a normal domain outcome, such as a lookup that found nothing; local branching on Effect.result or Effect.either that then re-fails or handles each case; aggregates that intentionally collect per-item successes and failures as data; and protocol encoders that serialize an error into a wire response. Does any function in this file report a failure as a successful value, for example by returning or succeeding with { ok: false }, an object with an error or errors field, an Either, Result, or Exit, an Error instance, or null, undefined, or Option.none() meaning that an operation failed, instead of failing in the Effect error channel?",
    cutoff: 0.75,
    message: "Keep failures in the Effect error channel."
  },
  {
    id: "anti-slop-effect-jev/shallow-service",
    target: "file",
    question:
      "Ignore non-exported adapter helpers, and operations that add validation, authorization, decoding, mapping to domain types, error narrowing, caching, retries, or orchestration of several calls; adding only a span or a log does not make an operation deep. Does this file define an Effect service (a Context.Service class, its make effect, or the layer implementing it) with a public operation that only calls one method on one dependency and returns that result unchanged, or a public operation whose input or output types include an HTTP or SDK client, a database row or query-builder type, a connection, a token, or a credential?",
    cutoff: 0.75,
    message: "Expose a domain operation instead of forwarding a dependency's API."
  },
  {
    id: "anti-slop-effect-jev/swallow-without-capture",
    target: "file",
    question:
      "Exclude expected domain outcomes, normal peer disconnects, re-failures, explicit protocol mappings and branches with logging or earlier tapError. Showing the actual failure reason to a user counts as reporting. Follow failure events through the UI update and view. Does a catch, ignore or fallback discard an unexpected infrastructure failure or defect and silently return success, a default or a generic response? A generic response without any internal reporting of the defect still counts. Check for acknowledgments that hide a failed operation.",
    cutoff: 0.7,
    message: "Capture unexpected failures before falling back."
  },
  {
    id: "anti-slop-effect-jev/unbounded-retry",
    target: "file",
    question:
      "Look for an actual call to Effect.retry, Stream.retry, Effect.retryOrElse or another retry operator, including pipe steps. Ignore repeat of successful work. Does the retry either lack an attempt or elapsed-time bound (such as a bare Schedule.spaced or exponential schedule) or retry permanent as well as transient failures? A times limit alone retries every error. Count that as a problem unless the incoming error channel is already limited to transient failures. A while or until predicate can restrict which errors are retried.",
    cutoff: 0.7,
    message: "Bound retries and select transient errors."
  },
  {
    id: "anti-slop-effect-jev/network-call-in-transaction",
    target: "file",
    question:
      "Ignore transaction bodies that only read and write the database, and external calls made before the transaction starts or after it commits. Does this file run a database transaction (withTransaction, db.transaction, sql.withTransaction, or a similar transaction wrapper) whose body makes an HTTP, SDK, or model-provider call, publishes or sends a message, or sleeps or retries with backoff?",
    cutoff: 0.7,
    message: "Move remote calls and waits outside the database transaction."
  },
  {
    id: "anti-slop-effect-jev/read-then-write-race",
    target: "file",
    question:
      "Ignore reads used only for a response when the write does not depend on them. Ignore a guarded write such as an update with the expected prior state in its WHERE clause, an upsert or onConflict clause, a row lock such as SELECT FOR UPDATE, or a unique claim checking the affected-row count. A transaction by itself is not a row lock. Does this file read a database row and then conditionally insert or update the same row in a separate statement based on that read without one of these guards?",
    cutoff: 0.7,
    message: "Make the dependent read and write atomic."
  },
  {
    id: "anti-slop-effect-jev/unbounded-fanout",
    target: "file",
    question:
      "Does a parallel traversal over a runtime collection perform I/O with concurrency set to unbounded or derived from the input length? Check Effect.forEach, Effect.all and Stream.mapEffect options even after long callbacks. SQL statements, file reads and remote calls are all I/O. Ignore fixed tuples, fixed numeric caps and omitted concurrency (sequential).",
    cutoff: 0.7,
    message: "Bound parallel work over inputs of unknown size."
  },
  {
    id: "anti-slop-effect-jev/decode-after-status",
    target: "file",
    question:
      "Ignore responses already checked with filterStatusOk or a status match, responses from a client piped through filterStatusOk, and decoding of a separate error schema only for non-success statuses. Does this file decode an HTTP response body into a success schema or parse it as JSON without first checking or classifying the response status, or read the same response body more than once?",
    cutoff: 0.7,
    message: "Check the HTTP status before decoding the success body and read it only once."
  },
  {
    id: "anti-slop-effect-jev/cache-in-method",
    target: "file",
    question:
      "Ignore caches constructed once while building a layer, a service make, or a module-level value and then shared. Does this file create a cache or memo, such as Cache.make, Cache.makeWith, Effect.cached, Effect.cachedWithTTL, or a Map used as a memo, inside a function or operation that runs on every call, or hand-build a TTL or in-flight cache from a Map plus timestamps, timers, or stored promises?",
    cutoff: 0.7,
    message: "Allocate the cache once for the service lifetime."
  },
  {
    id: "anti-slop-effect-jev/prefer-effect-module",
    target: "file",
    question:
      "Look for any of these exact code patterns. (1) A byte limit constant set to a number like 1_000_000 or multiplied by 1024 or 1000 without ByteSize. (2) Two if statements testing only the same discriminator (kind, action, $type) against different literals or enum members and returning a value in each branch. Allow intervening statements. (3) Manual typeof checks of multiple fields on one unknown input object outside Schema. (4) Building a filesystem path by concatenating directories and filenames with literal slashes instead of Path.join. Ignore compound guards, protocol identifiers, URLs and repository keys.",
    cutoff: 0.75,
    advisory: true,
    message:
      "Check byte limits (ByteSize), dispatch (Match), input validation (Schema) and filesystem paths (Path). Preserve wire formats and error behavior."
  },
  {
    id: "anti-slop-effect-jev/service-argument",
    target: "file",
    question:
      "Does an Effect operation receive a client, live session or client method as a function parameter and call it or pass it to another operation? Include Effect.fn generators and calls inside callbacks. Calling a method on a session parameter inside a promise wrapper counts. Calling a parameter typed as a method of a client counts even if only one method is passed. No existing service key is needed. Exclude data, Effect combinators, framework callback parameters, comparisons between different sources, and adapters that install a service using the parameter.",
    cutoff: 0.75,
    advisory: true,
    message: "Require the capability in the operation and provide it where the account or transport is selected."
  },
  {
    id: "anti-slop-effect-jev/repeated-layer-build",
    target: "file",
    question:
      "Locate the callback that runs once per item or request. Is a resource layer such as a connection pool or worker started or provided inside that callback with settings independent of the item? Check where the callback ends. A provider applied to the result of the entire traversal runs once. Exclude that case, service lookups, layer composition at startup, and resources configured for a particular tenant, account, transaction or transport.",
    cutoff: 0.85,
    advisory: true,
    message: "Build the shared resource once in the enclosing layer and require it in each operation."
  }
]

export const tests: ReadonlyArray<Rule> = [
  {
    id: "anti-slop-effect-jev/test-cannot-fail",
    target: "file",
    question:
      "Count a test that has no assertions, that asserts only on values the test itself constructed, that asserts a mock or fake returns what the test configured it to return, that asserts only facts the type system already guarantees, or whose only assertions run inside a loop over a list that may be empty; do not count tests whose assertions observe the output, error, or end state produced by the code under test, even if the expected output resembles the input. Does this file contain a test case (it, test, it.effect, it.live, it.prop, or a similar test registration) that would still pass if the behavior named in its title were broken or removed?",
    cutoff: 0.7,
    message: "Assert an observable result that would change if the behavior broke."
  }
]

export const fowler: ReadonlyArray<Rule> = [
  {
    id: "anti-slop-martinfowler-jev/mysterious-name",
    target: "function",
    question:
      "Use the assigned name, including when Effect.fn wraps a generator. Ignore required interface names, trivial private helpers and clear domain verbs. A name need not list each implementation step. Does the name imply a pure operation that actually performs unexpected I/O or changes state, or use a generic verb that hides a specific responsibility?",
    cutoff: 0.7,
    message:
      "Possibly Mysterious Name: the name does not tell callers which steps this function performs or which effects (network, writes, retries, swallowed errors, cache) it has. Consider Rename Function: name every caller-visible step, for example `resolve` → `getCachedOrAcquireCredential`, `runLogged` → `logAndSuppressFailures`, `applyDeliveryMutation` → `loadMutateAndSaveDeliverySlot`."
  },
  {
    id: "anti-slop-martinfowler-jev/feature-envy",
    target: "function",
    question:
      "Does this function mostly operate on another module\u2019s object in a way that belongs in that module? Exclude mapping, serialization, plain data, own parameters and service orchestration.",
    cutoff: 0.75,
    message:
      "Possibly Feature Envy: this function mostly reads and works on another module's data instead of its own, so changes to that data's rules have to be made here too. Consider Move Function into the module or service that owns the data (in Effect, an operation on that service, so callers yield the service and call it instead of reaching into its fields)."
  },
  {
    id: "anti-slop-martinfowler-jev/data-clumps",
    target: "file",
    question:
      "Ignore groups that are already a named type, schema, or object passed as one value; pairs of values that are only ever used together once; and standard positional pairs such as (x, y) coordinates or (start, end) where a library API requires them separately. Does this file pass, store, or declare the same group of three or more related values (for example organizationId, projectId, and userId, or host, port, and protocol) as separate parameters, fields, or variables in two or more places, so that the group behaves like one concept without a name?",
    cutoff: 0.7,
    message:
      "Possibly Data Clumps: the same group of values travels together through several signatures or declarations here, so it is one concept without a name and every new use repeats the group. Consider Introduce Parameter Object or Extract Class (in Effect, one shared `Schema.Struct` for the group, passed and decoded as a single value)."
  },
  {
    id: "anti-slop-martinfowler-jev/primitive-obsession",
    target: "function",
    question:
      "Is there a concrete mix-up between interchangeable raw domain values, or a positional boolean selecting an operation that should be named? Exclude validation inputs, wire values, type-narrowed or schema-decoded fields, UI labels, named options and opaque cursors. Require evidence in this function\u2019s own signature or direct use.",
    cutoff: 0.75,
    message:
      "Possibly Primitive Obsession: raw strings, numbers, or flags here stand for domain concepts, so an ID can be swapped for another ID or an invalid status can flow through unchecked. Consider Replace Primitive with Object (in Effect, a `Schema.brand` type for each identifier or quantity and a `Schema.Literal` union for each fixed set of values, decoded once at the boundary)."
  },
  {
    id: "anti-slop-martinfowler-jev/middle-man",
    target: "file",
    question:
      "Ignore adapters that translate a third-party API into domain types, facades that narrow a large dependency to the few operations callers need, and operations that add validation, authorization, decoding, error mapping, caching, retries, or orchestration of several calls; adding only a span or a log does not count. Does this file define a class, service, or module where most public operations only forward their arguments to one method of one dependency and return its result unchanged?",
    cutoff: 0.75,
    message:
      "Possibly Middle Man: most operations here only forward to one dependency, so this layer adds a name and an indirection without adding behavior. Consider Remove Middle Man or Inline Function: let callers use the dependency directly, or move real behavior (validation, mapping, retries) into this layer so it earns its place."
  },
  {
    id: "anti-slop-martinfowler-jev/lazy-element",
    target: "file",
    question:
      "Does this file contain a trivial declaration whose callers would be at least as clear after inlining it without changing behavior? Check private values, identity functions, field selectors, argument forwarding and single-method classes. Include helpers that only construct an error or wrap it in Effect.fail, hiding its type at yield or mapError, even when exported for use in an app or example. Pay particular attention to one or a few visible uses and type signatures longer than the body. Neither size nor usage alone is a finding. Do not infer the total callers of an export. Exclude public SDK contracts, shared domain types, names explaining non-obvious logic, validation, redaction, recovery, meaningful error translation and required type, callback, injection or resource boundaries. Passing a function directly must preserve its receiver and callback arguments.",
    cutoff: 0.75,
    message:
      "Inline trivial helpers when the expression is clearer at the call site. Construct errors where they are yielded or mapped and preserve the cause."
  },
  {
    id: "anti-slop-martinfowler-jev/speculative-generality",
    target: "file",
    question:
      "Look for a private configurable branch, abstraction or extension point. Exclude public APIs, required parameters, documented options and exported configuration. Does the file prove that all callers of a private function omit an optional parameter, always pass the same flag, or leave some variant unused?",
    cutoff: 0.75,
    message:
      "Possibly Speculative Generality: this file carries options, parameters, or abstractions that no current caller needs, so readers maintain flexibility nothing uses. Consider Collapse Hierarchy, Inline Function, Change Function Declaration to drop the unused parameter, or Remove Dead Code."
  },
  {
    id: "anti-slop-martinfowler-jev/temporary-field",
    target: "file",
    question:
      "Ignore fields that are optional because the data is genuinely optional in the domain, lazily initialized caches with a clear owner, and fields set in a constructor or factory before the object is used. Does this file define a class, record type, or state object with fields that are only set and read during one operation or in one state, and are undefined, null, or meaningless the rest of the time, so readers must know which state the object is in to know which fields are valid?",
    cutoff: 0.75,
    message:
      "Possibly Temporary Field: some fields here are only meaningful in one operation or state and empty otherwise, so every reader must know the current state to trust them. Consider Extract Class for the fields and the code that uses them, or split the type into tagged variants (in Effect, a `Data.TaggedEnum` or `Schema.TaggedUnion` where each variant carries only its own fields)."
  },
  {
    id: "anti-slop-martinfowler-jev/insider-trading",
    target: "file",
    question:
      "Exclude a package’s own internal helpers, public exports and intentional test access. Treat relative imports within a single package as internal collaboration unless private representation is accessed. Does this file bypass another package’s public API or reach into private fields or storage layout owned by another module?",
    cutoff: 0.75,
    message:
      "Possibly Insider Trading: this module depends on another module's internals, so neither can change its private structure without breaking the other. Consider Move Function so the logic lives with the data it needs, or Hide Delegate so the other module exposes one public operation for what this code uses (in Effect, a service operation instead of reaching into its implementation)."
  },
  {
    id: "anti-slop-martinfowler-jev/data-class",
    target: "file",
    question:
      "Does a class expose mutable fields or trivial accessors while another function in this file enforces its business rules by changing those fields? Look for invariants or state transitions that belong on the class. Exclude DTOs, wire or database records, configuration, tagged variants and schema or data classes intended as plain values.",
    cutoff: 0.75,
    message:
      "Possibly Data Class: this class only holds fields and accessors while the rules for its data live in other code, so those rules are scattered and easy to bypass. Consider Move Function to put that behavior on the class, and Encapsulate Record to stop exposing mutable fields; if the type is meant to be plain data, model it as an immutable `Schema.Struct` instead."
  },
  {
    id: "anti-slop-martinfowler-jev/comments",
    target: "function",
    question:
      "Ignore comments explaining why, constraints, preconditions, race conditions, protocol semantics, trade-offs, safety or other invariants. Ignore docs, TODOs and directives. Require a specific comment that can be deleted without losing information. Does a comment in this body merely restate the immediately following code, describe its syntax in words, or label a step?",
    cutoff: 0.7,
    message:
      "Possibly Comments: these comments narrate what the code does, which means the code is not saying it itself. Consider Extract Function named after each commented step, Rename Variable or Rename Function so the name carries the explanation, or Introduce Assertion for a commented assumption; keep only comments that explain why."
  },
  {
    id: "anti-slop-martinfowler-jev/repeated-switches",
    target: "file",
    question:
      "Ignore a single switch or match, switches over values from an external protocol that this code does not own when they appear only at one decoding boundary, and exhaustive Match.tags or Match.type handlers over a tagged union defined in one place. Does this file switch on, or chain if/else or ternaries over, the same kind or type tag of the same union in two or more places, even through differently named variables, so that adding a new case would require editing each of those places?",
    cutoff: 0.7,
    message:
      "Possibly Repeated Switches: this file dispatches on the same union's cases in several places, so adding a case means finding and editing each one. Consider Replace Conditional with Polymorphism (in Effect, define the cases once as a `Data.TaggedEnum` or `Schema.TaggedUnion` and handle them in one exhaustive `Match` per behavior, or move each case's behavior onto its variant)."
  }
]
