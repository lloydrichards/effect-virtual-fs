/**
 * Converts core metadata and validates inputs for the Effect FileSystem adapter.
 *
 * @internal
 * @since 0.1.0
 */
import * as BytePath from "@effect-vfs/core/BytePath"
import * as Metadata from "@effect-vfs/core/Metadata"
import * as Target from "@effect-vfs/core/Target"
import { VfsError } from "@effect-vfs/core/VfsError"
import type * as Vfs from "@effect-vfs/core/VirtualFileSystem"
import * as ByteSize from "effect/ByteSize"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import type * as FileSystem from "effect/FileSystem"
import * as Option from "effect/Option"
import { type PlatformError, systemError } from "effect/PlatformError"
import * as Predicate from "effect/Predicate"
import { argumentError } from "./platformError.js"

// Keyed by every kind, so a new kind fails to compile here as it does in typedMode.
/** @internal */
export const FILE_INFO_TYPE = {
  directory: "Directory",
  file: "File",
  symlink: "SymbolicLink"
} as const satisfies Record<Vfs.Metadata["kind"], FileSystem.File.Type>

/** @internal */
export const info = Effect.fnUntraced(function*(
  value: Vfs.Metadata,
  pathOrDescriptor: string | number,
  method: string = "stat"
): Effect.fn.Return<FileSystem.File.Info, PlatformError> {
  const date = (field: "atimeNs" | "mtimeNs" | "birthtimeNs") => {
    const result = DateTime.make(Number(value[field] / 1_000_000n))

    return Option.isSome(result)
      ? Effect.succeedSome(DateTime.toDateUtc(result.value))
      : Effect.fail(systemError({
        module: "FileSystem",
        method,
        pathOrDescriptor,
        _tag: "InvalidData",
        description: `${field} cannot be represented as a JavaScript Date`
      }))
  }

  return {
    type: FILE_INFO_TYPE[value.kind],
    ino: Option.some(value.ino),
    // A volume has no device nodes, so dev and rdev are 0 by contract.
    dev: 0n,
    mode: Metadata.typedMode(value),
    uid: Option.some(value.uid),
    gid: Option.some(value.gid),
    nlink: Option.some(BigInt(value.nlink)),
    rdev: Option.some(0n),
    size: ByteSize.bytes(value.size),
    blksize: Option.none(),
    blocks: Option.none(),
    atime: yield* date("atimeNs"),
    mtime: yield* date("mtimeNs"),
    birthtime: yield* date("birthtimeNs")
  }
})

/** @internal */
export const validateMode = (mode: number | undefined, method: string) =>
  mode === undefined || (Number.isInteger(mode) && mode >= 0 && mode <= 0xffffffff)
    ? Effect.void
    : Effect.fail(argumentError(method, "mode must be an unsigned 32-bit integer"))

/** @internal */
export const sizeInput = (size: number | undefined, method: string, defaultValue?: number) => {
  const number = size === undefined ? defaultValue : size

  return Predicate.isNumber(number) && Number.isSafeInteger(number) && number >= 0
    ? Effect.succeed(BigInt(number))
    : Effect.fail(argumentError(method, "size must be a non-negative integer"))
}

/** @internal */
export const openOptions = Effect.fnUntraced(
  function*(flag: FileSystem.OpenFlag, mode: number | undefined, method: string) {
    if (!["r", "r+", "w", "wx", "w+", "wx+", "a", "ax", "a+", "ax+"].includes(flag)) {
      return yield* argumentError(method, "Unsupported open flag")
    }

    yield* validateMode(mode, method)
    const create = flag.startsWith("w") || flag.startsWith("a")

    const access = flag === "r" ? "read" : flag.endsWith("+") ? "readWrite" : "write"
    const append = flag.startsWith("a")
    const truncate = flag.startsWith("w")

    return create
      ? {
        access,
        create: flag.includes("x") ? "exclusive" : "ifMissing",
        mode: (mode ?? 0o644) & 0o7777,
        append,
        truncate
      } satisfies Vfs.OpenOptions
      : { access, create: "never", append, truncate } satisfies Vfs.OpenOptions
  }
)

const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })

// The text of a name or link target, failing as UnrepresentableName when it is not valid UTF-8.
/** @internal */
export const textOf = (bytes: Uint8Array, method: string): Effect.Effect<string, Vfs.VfsError> =>
  Effect.try({
    try: () => decoder.decode(bytes),
    catch: () => new VfsError({ code: "UnrepresentableName", operation: method })
  })

// The text of a byte path.
/** @internal */
export const textPath = (path: Vfs.BytePath, method: string): Effect.Effect<string, Vfs.VfsError> =>
  Effect.flatMap(BytePath.toBytes(path), (bytes) => textOf(bytes, method))

interface PathTargetFields {
  path: Vfs.PathInput
  relativeTo?: Vfs.DirectoryHandle
  followFinalSymlink?: boolean
}

// A path target with an optional base handle and symbolic link policy.
/** @internal */
export const at = (
  path: Vfs.PathInput,
  options?: { readonly relativeTo?: Vfs.DirectoryHandle | undefined; readonly followFinalSymlink?: boolean | undefined }
): Vfs.PathTarget => {
  const target: PathTargetFields = { path }

  if (options?.relativeTo !== undefined) target.relativeTo = options.relativeTo

  if (options?.followFinalSymlink !== undefined) target.followFinalSymlink = options.followFinalSymlink

  return Target.Target.Path(target)
}

// The names in a listing, as text.
/** @internal */
export const listingNames = (
  listing: Vfs.ObjectObservation<ReadonlyArray<Vfs.DirectoryEntry>>,
  method: string
): Effect.Effect<Array<string>, Vfs.VfsError> => Effect.forEach(listing.value, (entry) => textOf(entry.name, method))

/**
 * Private operation port; no caller construction or watch capability is required.
 * @internal
 */
export type FileSystemOperations = Omit<Vfs.Caller, symbol | "watch" | "withRoot" | "withDirectory" | "limits"> & {
  readonly limits: Omit<Vfs.Caller["limits"], "maxWatchEvents">
}
