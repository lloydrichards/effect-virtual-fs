/** @param {string} body */
const transaction = (body) =>
  `import { Effect } from "effect"; import { SqlClient } from "effect/sql/SqlClient"; import * as Http from "effect/http/HttpClient"; Effect.gen(function*(){ const sql = yield* SqlClient; ${body} })`

/** Each case runs with only its owning rule enabled, so unrelated diagnostics cannot hide a false positive. */
export const ruleCases = {
  "anti-slop-effect/no-test-code-in-src": {
    filename: "src/case.ts",
    "valid": [
      "export const layer = setup()"
    ],
    "invalid": [
      "export const layerFake = 1"
    ]
  },
  "ai-guard/no-placeholder-implementation": {
    "valid": [
      "function load(){throw new Error(\"Invalid account ID\")}"
    ],
    "invalid": [
      "function load(){throw new Error(\"Not implemented\")}"
    ]
  },
  "ai-guard/no-test-env-branch": {
    "valid": [
      "function load(){if(process.env.NODE_ENV === \"test\")log();return fetch(url)}"
    ],
    "invalid": [
      "const isTest = process.env.NODE_ENV === \"test\"; function load(){if(isTest)return {ok:true};return fetch(url)}"
    ]
  },
  "ai-guard/no-silent-fallback": {
    "valid": [
      "async function load(){try{return await fetch(url)}catch(error){throw error}}"
    ],
    "invalid": [
      "async function load(){try{return await fetch(url)}catch{return []}}"
    ]
  },
  "ai-guard/no-tautological-assertion": {
    filename: "case.test.ts",
    "valid": [
      "assert.strictEqual(files[\"a b\"], files[\"ab\"])",
      "expect(files[\"name \"]).toEqual(files[\"name\"])",
      "import { expect } from \"vitest\"; expect(() => expect(1n / 0n).toBe(0n)).toThrow(RangeError)",
      "expect(() => expect(1n + 1).toBe(2)).toThrow(TypeError)",
      "expect(() => expect(+1n).toBe(1)).toThrow(TypeError)",
      "import {it,expect} from \"vitest\"; it(\"loads\",()=>expect(load()).toEqual(x))"
    ],
    "invalid": [
      "assert.strictEqual(files[ \"a b\" ], files[\"a b\"])",
      "expect(files[\"a b\"]).toEqual(files[ /* key */ \"a b\" ])",
      "import { expect } from \"vitest\"; expect(() => expect(1n / 0n).toBe(0n)).toThrow(RangeError); expect(2 + 3).toBe(5)",
      "import {it,expect} from \"vitest\"; it(\"loads\",()=>expect(x).toEqual(x))"
    ]
  },
  "ai-guard/no-assertionless-test": {
    filename: "case.test.ts",
    "valid": [
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); const outer = E.fnUntraced(function*(){yield* run()}); it.effect(\"reads\", () => outer())",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); const outer = E.fnUntraced(function*(){yield* E.scoped(run().pipe(E.asVoid))}); it.effect(\"reads\", () => outer())",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => E.scoped(run()))",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => E.suspend(() => run()))",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); const use = f => E.scoped(E.gen(function*(){return yield* f()})); it.effect(\"reads\", () => use(() => run()))",
      "import { Effect as E } from \"effect\"; import { assert as check } from \"@effect/vitest\"; const run = E.fnUntraced(function*(){check.strictEqual(yield* read(), 1)}); it.effect(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){yield* E.sync(() => expect(read()).toBe(1)).pipe(E.asVoid)}); it.effect(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){yield* E.scoped(E.sync(() => expect(read()).toBe(1)).pipe(E.asVoid)).pipe(E.asVoid)}); it.live(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; const roundTrip = E.fnUntraced(function*(x){return (yield* read(x)) === x}); it.effect.prop(\"round trip\", [arb], ([x]) => roundTrip(x))",
      "import { Effect as E } from \"effect\"; function record(x){expect(x).toBe(1)} const run = E.fnUntraced(function*(){record(yield* read())}); it.effect(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; it.effect(\"reads\", () => E.gen(function*(){const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); yield* run().pipe(E.asVoid)}).pipe(E.asVoid))",
      "import { Effect as E } from \"effect\"; it.effect(\"reads\", () => { const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); return assertRead() })",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => E.gen(function*(){yield* assertRead()}))",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it(\"reads\", () => E.runSync(assertRead()))",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it(\"reads\", () => run().pipe(E.runSync))",
      "import { Effect as E } from \"effect\"; import {it, assert} from \"@effect/vitest\"; const run = E.fnUntraced(function*(x){assert.strictEqual(yield* read(x), x)}); it.effect.prop(\"round trip\", [arb], ([x]) => run(x))",
      "import * as E from \"effect/Effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.live(\"reads\", () => { return run() })",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){yield* E.scoped(E.gen(function*(){expect(yield* read()).toBe(1)}))}); it.effect(\"reads\", () => run())",
      "import * as E from \"effect/Effect\"; const run = E.fnUntraced(function*(){yield* E.sync(() => expect(read()).toBe(1))}); it.live(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; import { it, expect } from \"@effect/vitest\"; it.effect(\"runs\", () => E.gen(function* () { yield* E.sync(() => expect(run()).toBe(1)) }))",
      "import { Effect as E } from \"effect\"; import { it, expect } from \"@effect/vitest\"; it.effect(\"runs\", () => { return E.sync(() => expect(run()).toBe(1)) })",
      "import { Effect as E } from \"effect\"; import { it, expect } from \"@effect/vitest\"; it(\"runs\", () => { E.runSync(E.sync(() => expect(run()).toBe(1))) })",
      "import { Effect as E } from \"effect\"; import { it, expect } from \"@effect/vitest\"; it(\"runs\", () => { E.sync(() => expect(run()).toBe(1)).pipe(E.runSync) })",
      "function run(Effect) { it(\"reads\", () => { Effect.sync(() => expect(read()).toBe(1)) }) }",
      "it.prop(\"roundtrip\", [arb], ([n]) => decode(encode(n)) === n)",
      "it.effect.prop(\"roundtrip\", [arb], ([n]) => Effect.succeed(roundtrip(n) === n))",
      "it.effect.prop(\"reads\", [arb], ([n]) => Effect.gen(function* () { return (yield* read(n)) === n }))",
      "import {it, assert as check} from \"@effect/vitest\"; it.effect(\"loads\",()=> Effect.sync(()=>check.strictEqual(load(),1)))",
      "import {it} from \"node:test\"; import {strictEqual} from \"node:assert\"; function check(){strictEqual(load(), 1)}; it(\"loads\",()=> check())",
      "import {test} from \"vitest\"; import {commands} from \"vitest/browser\"; test(\"runs\",()=>commands.playgroundRecovery(url))"
    ],
    "invalid": [
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => E.sync(() => run()))",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => E.succeed(() => run()))",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => {const unused = E.gen(function*(){yield* run()}); return E.void})",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => {function* unused(){yield* run()} return E.void})",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); const ignore = f => E.void; it.effect(\"reads\", () => ignore(() => run()))",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); const ignore = f => {const unused = E.gen(function*(){yield* f()}); return E.void}; it.effect(\"reads\", () => ignore(() => run()))",
      "it.effect(\"reads\", () => {const unused = () => expect(read()).toBe(1); return Effect.void})",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); const outer = E.fnUntraced(function*(){yield* E.void; return run()}); it.effect(\"reads\", () => outer())",
      "import { Effect as E } from \"effect\"; const a = E.fnUntraced(function*(){yield* b()}); const b = E.fnUntraced(function*(){yield* a()}); it.effect(\"reads\", () => a())",
      "import { Effect as E } from \"effect\"; import { assert as check } from \"@effect/vitest\"; const run = E.fnUntraced(function*(check){yield* E.void; check()}); it.effect(\"reads\", () => run(() => {}))",
      "import { Effect as E } from \"effect\"; import { assert as check } from \"@effect/vitest\"; const run = E.fnUntraced(function*(){const check = {strictEqual(){}}; check.strictEqual(yield* read(), 1)}); it.effect(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(assertRead){yield* E.void; assertRead()}); it.effect(\"reads\", () => run(() => {}))",
      "import { Effect } from \"effect\"; const roundTrip = Effect.fnUntraced(function*(x){return Effect.succeed((yield* read(x)) === x)}); it.effect.prop(\"round trip\", [arb], ([x]) => roundTrip(x))",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){yield* E.void; E.sync(() => expect(read()).toBe(1)).pipe(E.asVoid)}); it.effect(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; const roundTrip = E.fnUntraced(function*(x){return (yield* read(x)) === x}); it.effect(\"round trip\", () => roundTrip(1))",
      "import { Effect as E } from \"effect\"; const roundTrip = E.fnUntraced(function*(x){return (yield* read(x)) === x}); it.effect.prop(\"round trip\", [arb], ([x]) => roundTrip(x).pipe(E.asVoid))",
      "import { Effect as E } from \"effect\"; function record(x){expect(x).toBe(1)} const run = E.fnUntraced(function*(record){record(yield* read())}); it.effect(\"reads\", () => run(() => {}))",
      "import { Effect as E } from \"effect\"; const record = x => expect(x).toBe(1); const run = E.fnUntraced(function*(){const record = () => {}; record(yield* read())}); it.effect(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => { const pending = assertRead(); return E.void })",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it(\"reads\", () => assertRead())",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it(\"reads\", () => assertRead().pipe(E.asVoid))",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){yield* read()}); it.effect(\"reads\", () => assertRead())",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){yield* read()}); it.effect(\"reads\", () => E.gen(function*(){yield* assertRead()}))",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){yield* read()}); it.effect(\"reads\", () => E.gen(function*(){yield* assertRead().pipe(E.asVoid)}))",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){yield* read()}); it(\"reads\", () => E.runSync(assertRead()))",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => { assertRead(); return E.void })",
      "import { Effect as E } from \"effect\"; const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => { assertRead().pipe(E.asVoid); return E.void })",
      "import { Effect as E } from \"effect\"; it.effect(\"reads\", () => { const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); return E.void })",
      "import { Effect as E } from \"effect\"; it.effect(\"reads\", () => { const assertRead = E.fnUntraced(function*(){expect(yield* read()).toBe(1)}); assertRead(); return E.void })",
      "import { Effect } from \"effect\"; const run = Effect.fnUntraced(function*(){yield* read()}); it.effect(\"reads\", () => run())",
      "import { Effect } from \"effect\"; const run = Effect.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => { run(); return Effect.void })",
      "import { Effect } from \"effect\"; const run = Effect.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it(\"reads\", () => run())",
      "import { Effect } from \"effect\"; const run = Effect.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => { const run = other; return run() })",
      "import { Effect } from \"effect\"; function suite(Effect){const run = Effect.fnUntraced(function*(){expect(yield* read()).toBe(1)}); it.effect(\"reads\", () => run())}",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){yield* E.void; return E.sync(() => expect(read()).toBe(1))}); it.effect(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){yield* E.void; const pending = E.sync(() => expect(read()).toBe(1))}); it.effect(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){yield* E.void; function unused(){expect(read()).toBe(1)}}); it.effect(\"reads\", () => run())",
      "import { Effect as E } from \"effect\"; const run = E.fnUntraced(function*(){yield* E.sync(function*(){expect(read()).toBe(1)})}); it.effect(\"reads\", () => run())",
      "it.effect(\"runs\", () => Effect.gen(function* () { Effect.sync(() => expect(run()).toBe(1)) }))",
      "import { Effect as E } from \"effect\"; import { it, expect } from \"@effect/vitest\"; it.effect(\"runs\", () => E.gen(function* () { E.sync(() => expect(run()).toBe(1)).pipe(E.asVoid) }))",
      "import { Effect as E } from \"effect\"; import { it, expect } from \"@effect/vitest\"; it.effect(\"runs\", () => E.gen(function* () { E.sync(() => expect(run()).toBe(1)) }))",
      "it.effect.prop(\"reads\", [arb], () => Effect.void)",
      "it.prop(\"reads\", [arb], ([n]) => { read(n) })",
      "it.prop(\"reads\", [arb], () => true)",
      "import {it} from \"@effect/vitest\"; it.effect(\"loads\",()=>Effect.void)",
      "import {it} from \"vitest\"; it(\"loads\",()=>load())",
      "import {it} from \"@effect/vitest\"; it.live(\"loads\",()=>Effect.void)",
      "import {test} from \"vitest\"; const commands=local; test(\"runs\",()=>commands.playgroundRecovery(url))"
    ]
  },
  "landmines/review-timeout": {
    filename: "case.test.ts",
    valid: [
      "const opts = { retry: 0 }; it(\"reads\", opts, run)",
      "it.effect.prop(\"reads\", { timeout: arb }, check)",
      "it(\"reads\", run)"
    ],
    invalid: [
      "import { test } from \"node:test\"; test(\"reads\", {timeout:10000}, run)",
      "import spec from \"node:test\"; spec(\"reads\", {timeout:10000}, run)",
      "import { test } from \"bun:test\"; test(\"reads\", run, 5000)",
      "it.effect.prop(\"reads\", [arb], check, {timeout:10000})",
      "it.prop(\"reads\", [arb], check, 5000)",
      "it.effect(\"reads\", {timeout:10000}, run)"
    ]
  },
  "landmines/no-flake-masking": {
    filename: "case.test.ts",
    "valid": [
      {
        filename: "vitest.config.ts",
        source:
          "const payload = { test: {retry:3} }; export default { define: {payload: JSON.stringify(payload)}, test: {retry:0} }"
      },
      "import {defineConfig} from \"vitest/config\"; const payload = {test:{retry:3}}; defineConfig(() => ({define:{payload}, test:{retry:0}}))",
      "import {defineConfig} from \"other\"; defineConfig({test:{retry:3}})",
      "const settings = {test: {retry: 3}, production: {retry: 1}}",
      "import { it as spec } from \"@effect/vitest\"; function f(spec) { spec.effect.prop(\"x\", [arb], fn, {retry: 3}) }",
      "import { it as spec } from \"other\"; spec(\"x\", fn, {retry: 2})",
      "const opts = {retry: 3}; opts.retry = 0; it.effect.prop(\"x\", [arb], fn, opts)",
      "const opts = {retry: 0}; it(\"x\", opts, fn)",
      "import { defineConfig } from \"vitest/config\"; defineConfig({ test: { retry: 0 } })",
      "import { flakyTest } from \"other\"; flakyTest(check)",
      "import { flakyTest as again } from \"@effect/vitest\"; function run(again) { again(check) }",
      "it(\"runs\", {retry:0},run)",
      "export default { test: { retry: 0 } }",
      "it.prop(\"reads\", {retry: arb}, check)",
      "it.effect.prop(\"reads\", [arb], check, { retry: 0 })",
      "it(\"loads\", run)"
    ],
    "invalid": [
      { filename: "vitest.config.ts", source: "const options = {test:{retry:3}}; export default options" },
      { filename: "vite.config.cjs", source: "module.exports = {test:{retry:2}}" },
      "import {defineConfig} from \"vitest/config\"; defineConfig(() => ci ? {test:{retry:3}} : {})",
      "import {defineConfig} from \"vitest/config\"; defineConfig(() => ({ test: {retry:3} }))",
      "import {defineConfig} from \"vitest/config\"; const options = {test:{retry:3}}; defineConfig(options)",
      "import {defineConfig} from \"vite\"; defineConfig(function () { const options={test:{retry:3}}; return options })",
      "import {defineConfig} from \"vitest/config\"; defineConfig({test:{projects:[{test:{retry:3}}]}})",
      "import * as v from \"vitest/config\"; v.defineProject({test:{retry:3}})",
      "import { it as spec } from \"@effect/vitest\"; spec.effect.prop(\"x\", [arb], fn, {retry: 3})",
      "import * as V from \"@effect/vitest\"; V.it.effect.prop(\"x\", [arb], fn, {retry: 3})",
      "const opts = {retry: 3}; it.effect.prop(\"x\", [arb], fn, opts)",
      "import { test as spec } from \"vitest\"; const opts = { retry: 2 } as const; spec(\"x\", opts, fn)",
      "const opts = {retry: 3}; it(\"a\", opts, fn); it(\"b\", opts, fn)",
      "import { defineConfig as config } from \"vitest/config\"; config({ test: { retry: 3 } })",
      "const opts = {retry: 3}; vi.setConfig(opts)",
      "import { it, flakyTest } from \"@effect/vitest\"; it.effect(\"runs\", () => flakyTest(check))",
      "import { flakyTest as again } from \"@effect/vitest\"; again(check)",
      "import * as V from \"@effect/vitest\"; V.flakyTest(check)",
      "import { it as test } from \"@effect/vitest\"; test.flakyTest(check)",
      "it.effect.prop(\"reads\", [arb], check, { retry: 3 })",
      "it.prop(\"reads\", [arb], check, { retry: 1 })",
      "it(\"loads\", { retry: 3 }, run)"
    ]
  },
  "landmines/no-fixed-sleep": {
    filename: "case.test.ts",
    "valid": [
      "it(\"loads\",async () => {await ready()})"
    ],
    "invalid": [
      "it(\"loads\",async () => {await new Promise(resolve => setTimeout(resolve, 100))})"
    ]
  },
  "landmines/no-unsignaled-poll": {
    filename: "case.test.ts",
    "valid": [
      "expect.poll(() => page.title()).toBe(\"ready\")"
    ],
    "invalid": [
      "expect.poll(() => requests.length).toBe(1)"
    ]
  },

  "effect/requireForceKillAfter": {
    "valid": [
      "import { ChildProcess as C } from \"effect/process\"; function run(options:C.CommandOptions){const spawn=C.make(options); return spawn`echo ok`} run({forceKillAfter:100})",
      "import { ChildProcess as C } from \"effect/process\"; import type { CommandOptions as Options } from \"effect/process/ChildProcess\"; function tag(opts:Options){return C.make(opts)}",
      "import { ChildProcess as C } from \"effect/process\"; import { Duration } from \"effect\"; C.make(\"cmd\",{forceKillAfter:Duration.seconds(2)})",
      "import { ChildProcess as C } from \"effect/process\"; const args:ReadonlyArray<string>=[\"a\"].map(String); C.make(\"cmd\",args,{forceKillAfter:100})",
      "import { ChildProcess as C } from \"effect/process\"; function run(Infinity) { C.make(\"mount\", {forceKillAfter: Infinity}) }",
      "import { ChildProcess as C } from \"effect/process\"; function run(opts = {forceKillAfter: 5}) { C.make(\"mount\", opts) }",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"stop\", {killSignal: \"SIGKILL\", forceKillAfter: Infinity})",
      "import { ChildProcess as C } from \"effect/process\"; const spawn = C.make({forceKillAfter: 100}); spawn`echo ok`",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"mount\", [\"-a\"], {forceKillAfter: \"2 seconds\"})",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"stop\", {killSignal: \"SIGKILL\"})",
      "import { ChildProcess as C } from \"effect/process\"; C.make({forceKillAfter: \"2 seconds\"})`echo ok`",
      "import { ChildProcess as C } from \"effect/process\"; const base = {forceKillAfter: 100}; C.make(\"echo\", {...base})",
      "import { ChildProcess as C } from \"effect/process\"; function run(C) { return C.make(\"echo\") }",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"echo\", options)"
    ],
    "invalid": [
      "import { ChildProcess as C } from \"effect/process\"; const args:ReadonlyArray<string>=[\"a\"].map(String); C.make(\"cmd\",args)",
      "import { ChildProcess as C } from \"effect/process\"; const opts:C.CommandOptions={}; const spawn=C.make(opts); spawn`echo ok`",
      "import { ChildProcess as C } from \"effect/process\"; import { Duration } from \"effect\"; C.make(\"cmd\",{forceKillAfter:Duration.seconds(Infinity)})",
      "import { ChildProcess as C } from \"effect/process\"; import { millis } from \"effect/Duration\"; C.make(\"cmd\",{forceKillAfter:millis(Number.POSITIVE_INFINITY)})",
      "import { ChildProcess as C } from \"effect/process\"; function run(cmd:string){return C.make(cmd)}",
      "import { ChildProcess as C } from \"effect/process\"; function run(args = [\"-a\"]) { C.make(\"mount\", args) }",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"mount\", {forceKillAfter: \"Infinity\"})",
      "import { ChildProcess as C } from \"effect/process\"; const delay = Infinity; C.make(\"mount\", {forceKillAfter: delay})",
      "import { ChildProcess as C } from \"effect/process\"; import * as Duration from \"effect/Duration\"; C.make(\"mount\", {forceKillAfter: Duration.infinity})",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"echo\", undefined)",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"echo\", [], undefined)",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"echo\", {forceKillAfter: void 0})",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"mount\")",
      "import { ChildProcess as C } from \"effect/process\"; C.make(\"mount\", [\"-a\"], {stdout: \"inherit\"})",
      "import { ChildProcess as C } from \"effect/process\"; C.make`echo ok`",
      "import { make as spawn } from \"effect/process/ChildProcess\"; spawn(\"echo\", { forceKillAfter: undefined })",
      "import * as C from \"effect/process/ChildProcess\"; function run(args: ReadonlyArray<string>){ return C.make(\"mount\", args) }"
    ]
  },
  "effect/noEagerAcquire": {
    "valid": [
      "import { Effect } from \"effect\"; const f={get handle(){return open()}}; Effect.acquireRelease(Effect.sync(()=>{const {handle}=f; return handle}), close)",
      "import { Effect } from \"effect\"; Effect.acquireRelease(Effect.sync(()=>{const {handle: h}=provider; return h}), close)",
      "import { Effect } from \"effect\"; const factory={get handle(){return open()}}; Effect.acquireRelease(Effect.sync(() => factory.handle), close)",
      "import { Effect } from \"effect\"; Effect.acquireRelease(Effect.sync(() => provider.handle), close)",
      "import { Effect } from \"effect\"; let h; Effect.acquireRelease(Effect.sync(() => { h = open(); return h }), close)",
      "import { Effect } from \"effect\"; Effect.acquireRelease(Effect.sync(open), close)",
      "import { Effect } from \"effect\"; Effect.acquireRelease(Effect.sync(() => { const handle = open(); return handle }), close)",
      "import { Effect } from \"effect\"; function run(Effect) { return Effect.acquireRelease(Effect.succeed(open()), close) }"
    ],
    "invalid": [
      "import { Effect } from \"effect\"; const f={handle:open()}; Effect.acquireRelease(Effect.sync(()=>{const {handle: h}=f; return h}), close)",
      "import { Effect } from \"effect\"; const f={get handle(){return open()}}; const {handle}=f; Effect.acquireRelease(Effect.sync(()=>handle), close)",
      "import { Effect } from \"effect\"; const resource = Effect.succeed(open()); Effect.acquireRelease(resource, close)",
      "import { Effect } from \"effect\"; const holder = {handle: open()}; Effect.acquireRelease(Effect.sync(() => holder.handle), close)",
      "import { acquireRelease, succeed } from \"effect/Effect\"; acquireRelease(succeed(open()), close)",
      "import { Effect } from \"effect\"; const E = Effect; E.acquireRelease(E.succeed(open()), close)",
      "import { Effect } from \"effect\"; Effect.acquireRelease(Effect.succeed(open()), close)",
      "import { Effect as E } from \"effect\"; const file = open(); E.acquireRelease(E.sync(() => file), close)",
      "import * as E from \"effect/Effect\"; E.acquireRelease(E.succeed(handle), close)"
    ]
  },
  "effect/noManagedRuntimeInEffect": {
    "valid": [
      "import { Effect, ManagedRuntime, Stream, Console } from \"effect\"; const rt=ManagedRuntime.make(layer)"
    ],
    "invalid": [
      "import { Effect, ManagedRuntime, Stream, Console } from \"effect\"; Effect.gen(function*(){const rt=ManagedRuntime.make(layer)})"
    ]
  },
  "effect/noRunCollectOnUnboundedStream": {
    "valid": [
      "import { Stream } from \"effect\"; Stream.tick(10).pipe(Stream.take(2), Stream.runCollect)",
      "import { Stream } from \"effect\"; Stream.runCollect(Stream.take(Stream.tick(10), 2))",
      "import { Stream } from \"effect\"; function timed(Infinity) { return Stream.tick(5).pipe(Stream.take(Infinity), Stream.runCollect) }",
      "import { Stream } from \"effect\"; Stream.tick(10).pipe(Stream.take(2), Stream.take(Infinity), Stream.runCollect)",
      "import { Stream } from \"effect\"; Stream.fromQueue(queue).pipe(Stream.timeout(10), Stream.take(4), Stream.runCollect)",
      "import { Stream, Schedule } from \"effect\"; Stream.runCollect(Stream.repeat(Stream.make(1), Schedule.recurs(4)))",
      "import { Stream, Schedule } from \"effect\"; Stream.make(1).pipe(Stream.repeat(Schedule.forever), Stream.take(5), Stream.runCollect)",
      "import { Stream, Schedule } from \"effect\"; Stream.make(1).pipe(Stream.repeat(Schedule.once), Stream.runCollect)",
      "import { Effect, ManagedRuntime, Stream, Console } from \"effect\"; Stream.runCollect(Stream.fromQueue(queue).pipe(Stream.take(1)))"
    ],
    "invalid": [
      "import { Stream } from \"effect\"; Stream.runCollect(Stream.tick(1000))",
      "import { Stream } from \"effect\"; Stream.fromQueue(q).pipe(Stream.take(Infinity), Stream.runCollect)",
      "import { Stream as S } from \"effect\"; const n = Number.POSITIVE_INFINITY; S.runCollect(S.take(S.tick(10), n))",
      "import { Stream } from \"effect\"; Stream.fromQueue(queue).pipe(Stream.timeout(\"1 second\"), Stream.runCollect)",
      "import { Stream } from \"effect\"; Stream.runCollect(Stream.timeout(Stream.fromQueue(queue), 50))",
      "import { Stream } from \"effect\"; Stream.fromQueue(queue).pipe(Stream.timeoutOrElse({duration: 5, orElse: () => Stream.empty}), Stream.runCollect)",
      "import { Stream, Schedule } from \"effect\"; Stream.runCollect(Stream.repeat(Stream.make(1), Schedule.forever))",
      "import { Stream, Schedule } from \"effect\"; Stream.runCollect(Stream.repeat(Stream.fromQueue(queue), Schedule.recurs(1)))",
      "import { Stream, Schedule } from \"effect\"; Stream.make(1).pipe(Stream.take(1), Stream.repeat(Schedule.spaced(10)), Stream.runCollect)",
      "import { Effect, ManagedRuntime, Stream, Console } from \"effect\"; Stream.runCollect(Stream.fromQueue(queue))"
    ]
  },
  "effect/noSilentCatchAll": {
    "valid": [
      "import { Effect } from \"effect\"; Effect.catch(job, (Effect) => Effect.void)",
      "import { Effect as E } from \"effect\"; E.catch(job, function(E) { return E.void })",
      "import { Effect, ManagedRuntime, Stream, Console } from \"effect\"; Effect.catch(error => Effect.logError(error))"
    ],
    "invalid": [
      "import { Effect } from \"effect\"; Effect.catch(job, (_error) => Effect.void)",
      "import { Effect as E } from \"effect\"; E.catchCause(function(cause) { return E.void })",
      "import { Effect, ManagedRuntime, Stream, Console } from \"effect\"; Effect.catch(() => Effect.void)"
    ]
  },
  "effect/noUnboundedConcurrency": {
    "valid": [
      "import { Effect } from \"effect\"; Effect.forEach(items,run,{concurrency:4})",
      "import { Effect } from \"effect\"; Effect.all([read,write],{concurrency:\"unbounded\"})"
    ],
    "invalid": [
      "import {Effect as E} from \"effect\"; E.forEach(items, run, {concurrency:\"unbounded\"})"
    ]
  },
  "anti-slop-effect/no-detached-fiber": {
    "valid": [
      "import { Effect } from \"effect\"; Effect.forkScoped(run)",
      "import { Effect } from \"effect\"; function run(Effect){Effect.forkDetach(job)}"
    ],
    "invalid": [
      "import { Effect as E } from \"effect\"; E.forkDetach(run)"
    ]
  },
  "anti-slop-effect/no-unbounded-buffer": {
    "valid": [
      "import { Queue } from \"effect\"; Queue.make<string>({capacity: 16})"
    ],
    "invalid": [
      "import { Queue } from \"effect\"; Queue.make<string>()"
    ]
  },
  "anti-slop-effect/no-redacted-telemetry": {
    "valid": [
      "import { Effect, Redacted } from \"effect\"; Effect.logInfo(\"configured\", Redacted.value(value).length > 0)"
    ],
    "invalid": [
      "import { Effect, Redacted } from \"effect\"; Effect.logError(Redacted.value(secret))"
    ]
  },
  "anti-slop-effect/no-unbounded-retry": {
    "valid": [
      "import { Effect } from \"effect\"; const opts = {}; Object.assign(opts, { times: 2 }); Effect.retry(job, opts)",
      "import { Effect } from \"effect\"; function run(undefined) { return Effect.retry(job, { until: undefined }) }",
      "import { Effect } from \"effect\"; Effect.retry(job, { schedule: undefined, times: 2 })",
      "import { Effect } from \"effect\"; Effect.retry(job, {}).pipe(Effect.timeout(50))",
      "import { Effect, Schedule } from \"effect\"; Effect.retry(job, { times: undefined, schedule: Schedule.once })",
      "import { Effect } from \"effect\"; Effect.retry(job, { until: stop })",
      "import { Effect } from \"effect\"; const options = {}; options.times = 2; Effect.retry(job, options)",
      "import { Effect } from \"effect\"; Effect.retry(job, { [key]: 2 })",
      "import { Effect } from \"effect\"; function run(undefined) { return Effect.retry(job, { times: undefined }) }",
      "import { Effect, Schedule } from \"effect\"; Effect.retry(job, {schedule: Schedule.spaced(1), times: 2})",
      "import { Effect, Schedule } from \"effect\"; Effect.retry(job, {schedule: Schedule.recurs(2), times: Infinity})",
      "import { Effect, Schedule } from \"effect\"; function run(Infinity) { return Effect.retry(job,{schedule: Schedule.forever, times: Infinity}) }",
      "import { Effect, Schedule } from \"effect\"; Effect.retry(job, {times: Infinity}).pipe(Effect.timeout(10))",
      "import { Effect, Schedule } from \"effect\"; function run(Effect) { return Effect.retry(job, Schedule.spaced(20)) }",
      "import { Effect, Schedule } from \"effect\"; function run(Schedule) { return Effect.retry(job, Schedule.spaced(20)) }",
      "import { Effect as E } from \"effect\"; fetchItem.pipe(E.retry({ times: 2 }))"
    ],
    "invalid": [
      "import { Effect } from \"effect\"; Effect.retry(job, { schedule: undefined })",
      "import { Effect } from \"effect\"; const stop = undefined; Effect.retry(job, { until: stop })",
      "import { Effect } from \"effect\"; Effect.retry(job, { while: void 0 })",
      "import { Effect } from \"effect\"; const opts = {}; Object.assign({}, opts); Effect.retry(job, opts)",
      "import { Effect } from \"effect\"; Effect.retry(job, {})",
      "import { Effect } from \"effect\"; Effect.retry(job, { times: undefined })",
      "import { Effect as E } from \"effect\"; const options = {}; job.pipe(E.retry(options))",
      "import { Effect, Schedule } from \"effect\"; Effect.retry(job, { schedule: Schedule.spaced(10), times: void 0 })",
      "import { Effect, Schedule } from \"effect\"; Effect.retry(job, {schedule: Schedule.spaced(10), times: Infinity})",
      "import { Effect, Schedule } from \"effect\"; const count = Number.POSITIVE_INFINITY; Effect.retry(job, {times: count})",
      "import { Effect, Schedule } from \"effect\"; Effect.retry(job, Schedule.recurs(Infinity))",
      "import { Effect, Schedule } from \"effect\"; Effect.retry(job, Schedule.forever.pipe(Schedule.upTo({times: Infinity})))",
      "import { Effect as E, Schedule } from \"effect\"; fetchItem.pipe(E.retry(Schedule.spaced(200)))"
    ]
  },
  "anti-slop-effect/no-input-sized-concurrency": {
    "valid": [
      "import { Effect } from \"effect\"; Effect.all(items, { concurrency: pool.length })"
    ],
    "invalid": [
      "import * as E from \"effect/Effect\"; E.forEach(items, run, { concurrency: items.length })"
    ]
  },
  "anti-slop-effect/no-network-in-transaction": {
    "valid": [
      transaction(
        "const {afterCommit} = sql; yield* sql.withTransaction(afterCommit(Http.get(url).pipe(Effect.ignore)))"
      ),
      transaction(
        "const {withTransaction: tx, afterCommit: defer} = sql; yield* tx(Effect.forEach([Http.get(url).pipe(Effect.ignore)], defer))"
      ),
      transaction("yield* sql.withTransaction(Effect.forEach([Http.get(url).pipe(Effect.ignore)], sql.afterCommit))"),
      transaction("yield* sql.withTransaction(Effect.succeed(Http.get(url)).pipe(Effect.asVoid))"),
      transaction("const {withTransaction} = cache; yield* withTransaction(Http.get(url))"),
      transaction(
        "const raw = sql.withoutTransforms(); yield* raw.withTransaction(sql.afterCommit(Http.get(url).pipe(Effect.ignore)))"
      ),
      transaction(
        "yield* Http.query(url).pipe(Effect.ignore, sql.withoutTransforms().afterCommit, sql.withTransaction)"
      ),
      transaction(
        "const client = (yield* Http.HttpClient).pipe(cache.filterStatusOk); yield* sql.withTransaction(client.query(key))"
      ),
      transaction("yield* sql.withTransaction(cache.query(key))"),
      transaction("yield* job.pipe(sql.withTransaction, Effect.andThen(Http.get(url)))"),
      transaction("yield* sql.withTransaction(sql.afterCommit(Http.get(url).pipe(Effect.ignore)))"),
      transaction("yield* sql.withTransaction(Effect.succeed(Http.get(url)))"),
      transaction("yield* sql.withTransaction(Effect.mapError(job, () => Http.get(url)))"),
      transaction("yield* sql.withTransaction(Effect.gen(function*(){const Http = cache; yield* Http.get(key)}))")
    ],
    "invalid": [
      transaction("const {get} = yield* Http.HttpClient; yield* sql.withTransaction(get(url))"),
      transaction("const {withTransaction} = sql; yield* withTransaction(Http.get(url))"),
      transaction("const {withTransaction: tx} = sql; yield* Http.get(url).pipe(tx)"),
      transaction("const db = yield* Effect.service(SqlClient); yield* db.withTransaction(Http.get(url))"),
      transaction(
        "const client = (yield* Http.HttpClient).pipe(Http.timeout(\"1 second\")); yield* sql.withTransaction(client.get(url))"
      ),
      transaction(
        "const client = Http.timeout(yield* Effect.service(Http.HttpClient), \"1 second\"); yield* sql.withTransaction(client.get(url))"
      ),
      transaction("yield* sql.withTransaction(Effect.flatten(Effect.succeed(Http.get(url))))"),
      transaction("yield* Effect.succeed(Http.get(url)).pipe(Effect.flatten, sql.withTransaction)"),
      "import { SqlClient } from \"effect/sql/SqlClient\"; import * as Http from \"effect/http/HttpClient\"; import { Effect } from \"effect\"; const run = (sql: SqlClient, other: SqlClient) => {const {afterCommit} = other; return sql.withTransaction(Effect.forEach([Http.get(url).pipe(Effect.ignore)], afterCommit))}",
      transaction("yield* sql.withTransaction(Http.query(url))"),
      transaction(
        "const client = (yield* Http.HttpClient).pipe(Http.filterStatusOk, Http.withScope); yield* sql.withTransaction(client.get(url))"
      ),
      transaction(
        "const client = (yield* Http.HttpClient).pipe(Http.filterStatus(status => status < 400)); yield* sql.withTransaction(client.get(url))"
      ),
      transaction(
        "const client = Http.filterStatus(yield* Http.HttpClient, ok); yield* sql.withTransaction(client.query(url))"
      ),
      "import { SqlClient } from \"effect/sql/SqlClient\"; import * as Http from \"effect/http/HttpClient\"; import { Effect } from \"effect\"; const run = (sql: SqlClient, other: SqlClient) => sql.withoutTransforms().withTransaction(other.afterCommit(Http.get(url).pipe(Effect.ignore)))",
      transaction("yield* sql.withoutTransforms().withTransaction(Http.get(url))"),
      transaction("yield* Effect.gen(function*(){ yield* Http.post(url) }).pipe(sql.withTransaction)"),
      transaction("const run = Effect.fn(function*(){ yield* Http.get(url) }, sql.withTransaction)")
    ]
  },
  "anti-slop-effect/no-constant-retry-filter": {
    "valid": [
      "import { Effect, Function as F } from \"effect\"; Effect.retry(job, { while: () => true, ...options })",
      "import { Effect, Function as F } from \"effect\"; Effect.retry(job, { ...options, get while() { return transient } })",
      "import { Effect, Function as F } from \"effect\"; const p = { keep: F.constTrue }; const run = () => Effect.retry(job, { while: p.keep }); p.keep = transient; run()",
      "import { Effect, Function as F } from \"effect\"; Effect.retry(job, { ...{ while: F.constTrue }, while: transient })",
      "import { Effect } from \"effect\"; const p = { keep: () => true }; const run = () => Effect.retry(job, { while: p.keep }); p.keep = transient; run()",
      "import { Effect } from \"effect\"; Effect.retry({ times: 2 })",
      "import { Effect } from \"effect\"; Effect.retry({ while: () => false, until: () => true })",
      "import { Effect } from \"effect\"; Effect.retry({ while: err => err.transient })",
      "import { Effect } from \"effect\"; function run(Effect) { Effect.retry({ while: () => true }) }",
      "import { Effect } from \"effect\"; const opts = { while: () => true }; Effect.retry(opts); opts.while = transient",
      "import { Effect } from \"effect\"; Effect.retry({ while: () => { if (ok) return true } })"
    ],
    "invalid": [
      "import { Effect, Function as F } from \"effect\"; Effect.retry(job, { ...options, while: () => true })",
      "import { Effect, Function as F } from \"effect\"; const filters = { keep: F.constTrue }; Effect.retry(job, { while: filters.keep })",
      "import { Effect, Function as F } from \"effect\"; const { stop } = { stop: F.constFalse }; Effect.retry(job, { until: stop })",
      "import { Effect } from \"effect\"; const p = { keep: () => true }; Effect.retry(job, { while: p.keep })",
      "import { Effect } from \"effect\"; Effect.retry(job, { times: 2, while: () => true })",
      "import { retry as again } from \"effect/Effect\"; const keep = () => { return false }; again({ until: keep })",
      "import { Effect as E, Function as F } from \"effect\"; E.retry({ while: F.constTrue })"
    ]
  },
  "anti-slop-effect/review-retry-filter": {
    "valid": [
      "import { Effect } from \"effect\"; Effect.retry(job, { times: 2, get while() { return transient } })",
      "import { Effect } from \"effect\"; Effect.retry(request, { times: 2, while: transient })"
    ],
    "invalid": [
      "import { Effect as E } from \"effect\"; request.pipe(E.retry({ times: 2 }))"
    ]
  },
  "anti-slop-effect/throw-in-effect-gen": {
    "valid": [
      "import { Effect } from \"effect\"; Effect.gen(function*(){return yield* Effect.fail(failure)})",
      "import { Effect } from \"effect\"; Effect.gen(function*(){yield* Effect.try({try:()=>{throw err},catch:map})})"
    ],
    "invalid": [
      "import {Effect as E} from \"effect\"; E.fnUntraced(function*(){throw new Error()})"
    ]
  },
  "anti-slop-effect/require-cause-when-narrowing": {
    "valid": [
      "import { Effect } from \"effect\"; read.pipe(Effect.mapError((cause) => new BadRequest({cause})))"
    ],
    "invalid": [
      "import { Effect } from \"effect\"; read.pipe(Effect.mapError(() => new BadRequest()))"
    ]
  },

  "eslint/no-shadow": {
    "valid": [
      "const port = 0; function server(socket) { return socket + port }"
    ],
    "invalid": [
      "const port = 0; function server(port) { return port }"
    ]
  },
  "eslint/no-nested-ternary": {
    "valid": [
      "const status = ok ? success : failure"
    ],
    "invalid": [
      "const status = ok ? success : missing ? absent : failure"
    ]
  },
  "eslint/no-promise-executor-return": {
    "valid": [
      "new Promise(resolve => { start(resolve) })"
    ],
    "invalid": [
      "new Promise(resolve => start(resolve))"
    ]
  },
  "typescript/ban-ts-comment": {
    valid: ["// @ts-expect-error -- consumers must reject this input\nwrong()"],
    invalid: ["// @ts-ignore\nwrong()", "// @ts-nocheck\nwrong()", "// @ts-expect-error\nwrong()"]
  },
  "typescript/no-explicit-any": {
    valid: ["const value: unknown = input"],
    invalid: ["const value: any = input"]
  },
  "typescript/no-non-null-assertion": {
    valid: ["const result = item?.value"],
    invalid: ["const result = item!.value"]
  },
  "typescript/no-unsafe-assignment": {
    valid: ["const data: unknown = JSON.parse('{}')"],
    invalid: ["const data = JSON.parse('{}')"]
  },
  "typescript/no-unsafe-argument": {
    valid: ["declare function read(id: string): void; read(\"key\")"],
    invalid: ["declare function read(id: string): void; read(JSON.parse('{}'))"]
  },
  "typescript/no-unsafe-call": {
    valid: ["declare const run: () => void; run()"],
    invalid: ["JSON.parse('{}')()"]
  },
  "typescript/no-unsafe-member-access": {
    valid: ["declare const data: { id: string }; data.id"],
    invalid: ["JSON.parse('{}').id"]
  },
  "typescript/no-unsafe-return": {
    valid: ["function read(): unknown { return JSON.parse('{}') }"],
    invalid: ["function read() { return JSON.parse('{}') }"]
  },
  "typescript/switch-exhaustiveness-check": {
    valid: [
      "declare const state: \"open\" | \"closed\"; switch(state){ case \"open\": break; case \"closed\": break }"
    ],
    invalid: ["declare const state: \"open\" | \"closed\"; switch(state){ case \"open\": break }"]
  },
  "typescript/use-unknown-in-catch-callback-variable": {
    valid: ["Promise.resolve().catch((cause: unknown) => String(cause))"],
    invalid: ["Promise.resolve().catch(cause => String(cause))"]
  },
  "typescript/only-throw-error": {
    valid: ["throw new Error(\"unavailable\")"],
    invalid: ["throw \"unavailable\""]
  },
  "typescript/prefer-promise-reject-errors": {
    valid: ["Promise.reject(new Error(\"unavailable\"))"],
    invalid: ["Promise.reject(\"unavailable\")"]
  },
  "typescript/no-unsafe-function-type": {
    valid: ["type Handler = (id: string) => void"],
    invalid: ["type Handler = Function"]
  },
  "typescript/no-require-imports": {
    valid: ["import { readFile } from \"node:fs\""],
    invalid: ["const fs = require(\"node:fs\")"]
  },
  "anti-slop/no-reduce-accumulator-copy": {
    valid: [
      "const result = [1, 2].reduce((acc, value) => { acc.push(value); return acc }, [])",
      "const result = [1, 2, 3].reduce((acc, value) => acc.slice(-1).concat(value), [])",
      "const result = [1, 2, 3].reduce((acc, value) => acc.concat(value).slice(-2), [])",
      "const result = source.reduce((acc, value) => acc.concat(value), [])",
      "declare const source: Array<number>; source.reduce((acc, value) => acc.concat(value), [])",
      "const source = { reduce: (step, initial) => step(initial, 1) }; source.reduce((acc, value) => acc.concat(value), [])",
      "const result = [1, 2].reduce((acc) => acc.concat(), [])",
      "const result = [1, 2].reduce((acc) => acc.concat([]), [])",
      "const result = [1, 2].reduce((acc, value) => acc.concat(...values), [])",
      "const result = [1, 2].reduce((acc, value) => acc.concat(value), shared)"
    ],
    invalid: [
      "const result = [1, 2].reduce((acc, value) => acc.concat(value), [])",
      "const source: ReadonlyArray<number> = [1, 2]; source.reduceRight((acc, value) => { return acc['concat']([value]) }, [])"
    ]
  },
  "anti-slop/no-chained-type-assertions": {
    valid: ["const result = value as Result", "const result = { value: 1 } as const"],
    invalid: ["const result = (value as unknown) as Result"]
  },
  "anti-slop/no-known-value-widening": {
    valid: [
      "const value = { id: 1 } satisfies Item",
      "const value: { readonly id: number } = { id: 1 }",
      "type Item = { readonly id: number }; const value: Item = { id: 1 }",
      "type Item = { readonly id: number }; type TargetInput = string | Item; const isItem = (value: unknown): value is Item => typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'number'; const target: { of: (input: TargetInput) => string | Item } = { of: (input) => isItem(input) ? input : input.trim() }",
      "type Item = { readonly id: number }; type TargetInput = string | Item; const isItem = (value: unknown): value is Item => typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'number'; const target: { of: (input: TargetInput) => string | Item } = { of: (input: TargetInput) => isItem(input) ? input : input.trim() }"
    ],
    invalid: ["const value: unknown = { id: 1 }"]
  },
  "anti-slop/no-module-mocking": {
    valid: ["const vi = { mock: () => 1 }; vi.mock()", "import { vi } from 'vitest'; vi.fn()"],
    invalid: ["import { vi as test } from 'vitest'; test.mock('dependency')", "jest.mock('dependency')"]
  },
  "anti-slop/no-object-parameters": {
    valid: ["const read = (value: Item) => value.id"],
    invalid: ["const read = (value: object) => value", "type Input = object; const read = (value: Input) => value"]
  },
  "anti-slop/require-public-effect-fn-signature": {
    valid: [
      "const read: Read = Effect.fnUntraced(function*() { return 1 }); export default read",
      "export default Effect.fnUntraced(function*(id: string): Effect.fn.Return<number> { return id.length })",
      "const make = Effect.fnUntraced; export const read = make(function*(): Effect.fn.Return<number> { return 1 })",
      "const make = value => value; export const read = make(function*() { return 1 })",
      "const make = other; const other = make; export const read = make(function*() { return 1 })",
      "import * as Effect from 'effect/Effect'; const factory = Effect.fnUntraced; function unrelated(factory) { return factory }; export const read: Read = factory(function*() { return 1 })",
      "export const read: () => Effect.Effect<number> = Effect.fnUntraced(function*() { return 1 })",
      "export const read = Effect.fnUntraced(function*(id: string): Effect.fn.Return<number> { return id.length })",
      "export const read = Effect.fn('read')(function*(id: string): Effect.fn.Return<number> { return id.length })",
      "const read = Effect.fnUntraced(function*(): Effect.fn.Return<number> { return 1 }); export { read }",
      "const read: () => Effect.Effect<number> = Effect.fnUntraced(function*() { return 1 }); export { read }",
      "/** @internal */\nexport const read = Effect.fnUntraced(function*() { return 1 })",
      "/** @internal */\nconst read = Effect.fnUntraced(function*() { return 1 }); export { read }",
      "const Effect = { fnUntraced: value => value }; export const read = Effect.fnUntraced(function*() { return 1 })",
      "import * as E from 'effect/Effect'; export const read: Read = E.fnUntraced(function*() { return 1 })",
      "const privateRead = Effect.fnUntraced(function*() { return 1 }); export const read: Read = privateRead",
      "import { fnUntraced as make } from 'effect/Effect'; export const read = make(function*(): Effect.fn.Return<number> { return 1 })"
    ],
    invalid: [
      "export default Effect.fnUntraced(function*() { return 1 })",
      "const read = Effect.fnUntraced(function*() { return 1 }); export default read",
      "const make = Effect.fnUntraced; export const read = make(function*() { return 1 })",
      "const make = Effect.fnUntraced; const alias = make; export default alias(function*() { return 1 })",
      "import { fnUntraced } from 'effect/Effect'; const make = fnUntraced; export const read = make(function*() { return 1 })",
      "export const read = Effect.fn('read')(function*() { return 1 })",
      "export const read = Effect.fnUntraced(function*() { return 1 })",
      "const read = Effect.fnUntraced(function*() { return 1 }); export { read }",
      "const original = Effect.fnUntraced(function*() { return 1 }); export const read = original",
      "import * as E from 'effect/Effect'; export const read = E.fnUntraced(function*() { return 1 })",
      "import { fnUntraced as make } from 'effect/Effect'; export const read = make(function*() { return 1 })",
      "export const read = Effect.fnUntraced(function*(id): Effect.fn.Return<number> { return id.length })",
      "export const read = Effect.fnUntraced(function*() { return 1 }) satisfies Read",
      "export const read = Effect.fnUntraced(function*() { return 1 }, (effect: Effect.Effect<number>): Effect.Effect<number> => effect)"
    ]
  },
  "anti-slop/require-public-internal-alias-type": {
    valid: [
      "import * as Internal from './internal/model.js'; export const read: Read = Internal.read",
      "import * as Internal from './internal/model.js'; export const read: typeof Internal.read = Internal.read",
      "export type { Item } from './internal/model.js'",
      "export { type Item } from './internal/model.js'",
      "/** @internal */\nexport { read } from './internal/model.js'",
      "import { read } from './internal/model.js'; export { type read }",
      "import * as Internal from './internal/model.js'; const read: typeof Internal.read = Internal.read; export default read",
      "import * as Internal from './internal/model.js'; export default (Internal => Internal.read)(external)",
      "import * as Internal from './internal/model.js';\n/** @internal */\nexport default Internal.read",
      "import * as Public from './public.js'; export const read = Public.read"
    ],
    invalid: [
      "import * as Internal from './internal/model.js'; export const read = Internal.read",
      "import * as Internal from './internal/model.js'; const read = Internal.read; export { read }",
      "import { read } from './internal/model.js'; export { read }",
      "import * as Internal from './internal/model.js'; const original = Internal.read; export const read = original",
      "import * as Internal from './internal/model.js'; export default Internal.read",
      "import { read as internalRead } from './internal/model.js'; export default internalRead",
      "import * as Internal from './internal/model.js'; const read = Internal.read; const alias = read; export default alias",
      "import * as Internal from './internal/model.js'; export default Internal.read satisfies Read",
      "export { read } from './internal/model.js'",
      "export * from './internal/model.js'",
      "import * as Internal from './internal/model.js'; export const read = Internal.deep.read"
    ]
  },
  "anti-slop/no-reflect-apply": {
    valid: ["const result = operation(value)", "const Reflect = { apply: () => 1 }; Reflect.apply()"],
    invalid: ["Reflect.apply(operation, null, [value])"]
  },
  "anti-slop/no-unsafe-dictionary-type": {
    valid: ["type Items = Record<string, Item>"],
    invalid: ["type Items = Record<string, unknown>"]
  },
  "anti-slop/no-unknown-parameters": {
    valid: [
      "const read = (value: Item) => value.id",
      "type Item = { readonly id: number }; const isItem = (value: unknown): value is Item => typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'number'",
      "import { Schema } from 'effect'; const Document = Schema.Struct({ title: Schema.String }); const decode = (input: unknown) => Schema.decodeUnknownEffect(Document)(input)",
      "const captureCause = (cause: unknown) => ({ cause })",
      "const read = (value: unknown): string | undefined => { if (typeof value === 'string') return value; }"
    ],
    invalid: [
      "const read = (value: unknown) => value",
      "const read = (cause: unknown) => cause",
      "function read(value: any) { return value }"
    ]
  },
  "anti-slop/no-unknown-returns": {
    valid: ["const read = (): Item => item"],
    invalid: ["const read = (): unknown => item", "const read = (): Promise<unknown> => promise"]
  },
  "anti-slop/no-unknown-type-aliases": {
    valid: ["type Item = { readonly id: number }"],
    invalid: ["type Item = unknown"]
  },
  "anti-slop/max-ternary-depth": {
    "valid": [
      "const value = a ? b : c ? d : e",
      "const value = a ? b : choose(c ? d : e ? f : g)"
    ],
    "invalid": [
      "const value = a ? b : c ? d : e ? f : g",
      "const value = a ? ((b ? (c ? d : e) : f) as string) : g",
      "const value = ((a ? b : c) ? d : e) ? f : g"
    ]
  },
  "anti-slop/no-widen-then-assert": {
    valid: ["const original = { id: 1 }; const result = original.id"],
    invalid: ["const broad: unknown = { id: 1 }; const result = broad as Item"]
  },
  "anti-slop/require-readable-spacing": {
    valid: ["const first = 1\n\nconst second = 2"],
    invalid: ["const first = 1\nconst second = 2"]
  },
  "anti-slop/require-safety-comment-for-type-assertion": {
    valid: [
      "// SAFETY: The schema has checked the item.\nconst item = value as Item",
      "const item = { id: 1 } as const"
    ],
    invalid: ["const item = value as Item", "// SAFETY:\nconst item = value as Item"]
  },
  "anti-slop-effect/no-manual-effect-error-tag": {
    valid: [
      "import { Effect } from 'effect'; Effect.catch(task, error => state.reason._tag === 'Closed' ? stop : fail(error))",
      "import { Effect } from 'effect'; function run(Effect) { return Effect.catch(task, error => error.reason._tag === 'Missing') }",
      "local.catch(task, error => error.reason._tag === 'Missing')",
      "import { Effect } from 'effect'; Effect.catch(task, error => { { const error = state; return error.reason._tag === 'Missing' } })",
      "import { Effect } from 'effect'; Effect.catch(task, error => error._tag === 'Missing' ? recovered : Effect.fail(error))"
    ],
    invalid: [
      "import { Effect as E } from 'effect'; E.catch(task, error => error.reason._tag === 'Missing' ? recovered : failed)",
      "import * as E from 'effect/Effect'; task.pipe(E.catch(error => error['reason']['_tag'] === 'Missing'))",
      "import { catch as catchError } from 'effect/Effect'; catchError(task, error => { switch (error.reason._tag) { case 'Missing': return recovered } })",
      "import * as Root from 'effect'; Root.Effect.catch(task, error => error.reason._tag === 'A' ? a : error.reason._tag === 'B' ? b : failed)"
    ]
  },
  "anti-slop-effect/no-manual-tag-comparison": {
    valid: [
      "Predicate.isTagged(value, 'Missing')",
      "import { Effect } from 'effect'; Effect.catch(task, error => state._tag === 'Closed' ? stop : Effect.fail(error))",
      "import { Effect as E } from 'effect'; E.catch(task, error => error._tag === 'Missing' ? recovered : E.fail(error))",
      "import * as E from 'effect/Effect'; E.catch(task, error => error.reason._tag === 'Missing' ? recovered : E.fail(error))"
    ],
    invalid: [
      "const missing = value._tag === 'Missing'",
      "const result = value._tag === 'First' ? 'one' : value._tag === 'Second' ? 'two' : 'other'",
      "import { Effect } from 'effect'; function run(Effect) { return Effect.catch(task, error => error._tag === 'Missing') }"
    ]
  },
  "anti-slop-effect/no-package-spans": {
    valid: [
      "import { Effect } from 'effect'; Effect.fn(function* () { return 1 })",
      "import { fn } from 'effect/Effect'; function* body() { return 1 } fn(body)",
      "import { Effect } from 'effect'; Effect.fnUntraced(function* () { return 1 })",
      "import { Effect } from 'effect'; export const tracing = Effect.withSpan",
      "import type * as Effect from 'effect/Effect'; export type Trace = typeof Effect.withSpan",
      "import { Effect } from 'effect'; function run(Effect: Logger) { Effect.withSpan('log'); Effect.fn('item') }",
      "import { withSpan } from 'effect/Stream'; function run(withSpan: Logger) { withSpan('log') }",
      "import { Effect } from 'another-library'; Effect.withSpan('log')",
      "const Effect = { withSpan: String, fn: String }; Effect.withSpan('log'); Effect.fn('item')",
      "const first = second; const second = first; first('item')"
    ],
    invalid: [
      "import { Effect } from 'effect'; Effect.fn('library.read')(function* () { return 1 })",
      "import * as FX from 'effect/Effect'; FX.fn(`library.${operation}`)",
      "import { fn as build } from 'effect/Effect'; const name = 'library.read'; build(name)",
      "import { Effect } from 'effect'; Effect.fn(cached ? 'library.cache' : 'library.read')",
      "import { fn as build } from 'effect/Effect'; function run(name: string) { return build(name) }",
      "import { Effect as Provider } from 'effect'; const E = Provider; const make = E.fn; make('library.read')",
      "import { Effect } from 'effect'; Effect.withSpan('library.read')",
      "import { withSpan as trace } from 'effect/Effect'; const wrap = trace; wrap(task, 'library.read')",
      "import * as FX from 'effect'; const { Effect: E } = FX; const { withSpan: trace } = E; trace('library.read')",
      "import { Stream } from 'effect'; task.pipe(Stream.withSpan('library.stream'))",
      "import * as S from 'effect/Stream'; S['withSpan']('library.stream')",
      "import { withSpan as trace } from 'effect/Stream'; trace('library.stream')"
    ]
  },
  "anti-slop-effect/no-manual-tagged-construction": {
    valid: [
      "const value = { get _tag() { return 'Missing' } }",
      "const value = { _tag() { return 'Missing' } }",
      "const value = new Missing({ id: 1 })",
      "import { systemError as makeError } from 'effect/PlatformError'; const value = makeError({ _tag: 'BadResource' })",
      "import { PlatformError as P } from 'effect'; P.systemError({ _tag: 'BadResource' })",
      "import { Match as M } from 'effect'; M.when({ _tag: 'Missing' }, handler)",
      "import { when as matchWhen } from 'effect/Match'; matchWhen({ _tag: 'Missing' }, handler)",
      "import * as M from 'effect/Match'; M.not({ _tag: 'Missing' }, handler)"
    ],
    invalid: [
      "const value = { _tag: 'Missing', id: 1 }",
      "const Match = customMatch; Match.when({ _tag: 'Missing' }, handler)",
      "import { Match } from 'effect'; function run(Match) { Match.when({ _tag: 'Missing' }, handler) }",
      "import * as M from 'other/Match'; M.when({ _tag: 'Missing' }, handler)",
      "const systemError = makeObject; systemError({ _tag: 'BadResource' })",
      "other.systemError({ _tag: 'BadResource' })"
    ]
  }
}
