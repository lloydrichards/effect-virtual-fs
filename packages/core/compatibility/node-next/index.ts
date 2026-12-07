import { Search, VirtualFileSystem } from "@effect-vfs/core"
import type * as CallerModule from "@effect-vfs/core/Caller"
import { Entry, Target } from "@effect-vfs/core/Target"
import * as Vfs from "@effect-vfs/core/VirtualFileSystem"

export { Vfs as VirtualFileSystemModule, VirtualFileSystem }

import * as SearchModule from "@effect-vfs/core/Search"

export { Search, SearchModule }

import type { Snapshot } from "@effect-vfs/core/Snapshot"

export const content = (snapshot: Snapshot) => {
  const query: Search.ContentQuery = {
    root: "/",
    include: ["**"],
    pattern: Search.Pattern.cases.Literal.make({ pattern: "TODO" })
  }

  return {
    lines: Search.lines(snapshot, query),
    files: SearchModule.files(snapshot, query),
    counts: Search.countLines(snapshot, query),
    scanLines: SearchModule.scanLines(snapshot, query),
    scanFiles: Search.scanFiles(snapshot, query),
    scanCounts: SearchModule.scanCountLines(snapshot, query)
  }
}

// @ts-expect-error Engine implementation modules are not published package entrypoints.
import type * as _PrivateCoreModel from "@effect-vfs/core/internal/model"
import type * as Effect from "effect/Effect"
import type * as Scope from "effect/Scope"
import type { Equals as Equal } from "effect/Types"

type Assert<A extends true> = A

declare const caller: Vfs.Caller

declare const contractSnapshot: Snapshot

declare const query: Search.GlobQuery

const stat = caller.stat("/")

const opened = caller.open("/file", { access: "read" })

const dataFirst = Search.glob(contractSnapshot, query)

const dataLast = Search.glob(query)(contractSnapshot)

export type StatSuccess = Assert<Equal<Effect.Success<typeof stat>, Vfs.Metadata>>

export type StatFailure = Assert<Equal<Effect.Error<typeof stat>, Vfs.FsFailure>>

export type StatServices = Assert<Equal<Effect.Services<typeof stat>, never>>

export type HandleSuccess = Assert<Equal<Effect.Success<typeof opened>, Vfs.FileHandle>>

export type HandleFailure = Assert<Equal<Effect.Error<typeof opened>, Vfs.FsFailure>>

export type HandleScope = Assert<Equal<Effect.Services<typeof opened>, Scope.Scope>>

export type SearchResult = Assert<Equal<Effect.Success<typeof dataFirst>, Search.GlobReport>>

export type SearchFailure = Assert<Equal<Effect.Error<typeof dataFirst>, Search.GlobFailure>>

export type SearchServices = Assert<Equal<Effect.Services<typeof dataFirst>, never>>

export type SearchOverloads = Assert<Equal<typeof dataFirst, typeof dataLast>>

// @ts-expect-error An arbitrary object is not a caller-owned path, reference or handle.
const _invalidTarget = caller.stat({})

// @ts-expect-error Open access modes must be members of the public access vocabulary.
const _invalidAccess = caller.open("/file", { access: "execute" })

// @ts-expect-error A query requires an explicit root and include list.
const _invalidQuery = Search.glob(contractSnapshot, {})

declare const reference: Vfs.ObjectReference

const referenceStats = caller.stat.references?.([reference])

export type ReferenceStats = Assert<
  Equal<typeof referenceStats, Effect.Effect<ReadonlyArray<Vfs.Metadata>, Vfs.FsFailure> | undefined>
>

declare const file: Vfs.FileHandle

const byReference = Target.Reference({ reference })

const byHandle = Target.Handle({ handle: file })

const openedEntry = caller.open(Entry("file")("/"), {
  access: "readWrite",
  expectedChild: { reference, revision: 0n, atimeNs: 0n, mtimeNs: 0n }
})

export type ReferenceTag = Assert<Equal<typeof byReference._tag, "Reference">>

export type HandleTag = Assert<Equal<typeof byHandle._tag, "Handle">>

export type ReferenceBrand = Assert<Equal<Vfs.ObjectReference[CallerModule.ObjectReferenceId], true>>

export type EntryOpenSuccess = Assert<Equal<Effect.Success<typeof openedEntry>, Vfs.OpenEntryResult>>

export type EntryOpenFailure = Assert<Equal<Effect.Error<typeof openedEntry>, Vfs.FsFailure>>

export type EntryOpenScope = Assert<Equal<Effect.Services<typeof openedEntry>, Scope.Scope>>

export type OpenAccessField = Assert<
  Equal<typeof CallerModule.OpenOptions.fields.access.Type, "read" | "write" | "readWrite">
>

export type WriteAccessField = Assert<
  Equal<typeof CallerModule.WriteFileOptions.fields.access, typeof CallerModule.OpenOptions.fields.access>
>

export type UmaskField = Assert<Equal<typeof CallerModule.RootCallerOptions.fields.umask.Type, number>>
