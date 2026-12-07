/**
 * @internal
 * @since 0.9.0
 */
import * as Effect from "effect/Effect"
import * as FileSystem from "effect/FileSystem"
import * as PlatformError from "effect/PlatformError"
import * as Predicate from "effect/Predicate"
import * as Semaphore from "effect/Semaphore"

// Effect's glob skips BadResource as a missing path, and Unknown or PermissionDenied
// from readLink as a non-link. Preserve the original failure through those catches.
class GlobFailure extends PlatformError.PlatformError {
  constructor(readonly original: PlatformError.PlatformError) {
    super(new PlatformError.BadArgument({ module: "FileSystem", method: "glob", cause: original }))
  }
}

const protectResource = (error: PlatformError.PlatformError) => {
  const reason = error.reason

  if (
    Predicate.isTagged(reason, "BadResource") &&
    !(reason.module === "FileSystem" && (reason.description === "NotDirectory" ||
      (Predicate.hasProperty(reason.cause, "code") && reason.cause.code === "ENOTDIR")))
  ) return new GlobFailure(error)

  return error
}

const protectReadLink = (error: PlatformError.PlatformError) => {
  const reason = error.reason

  if (
    Predicate.isTagged(reason, "BadArgument") && reason.module === "FileSystem" && reason.method === "readLink" &&
    reason.description === "InvalidArgument"
  ) {
    // Report a known memory non-link in the form the walker recognizes on native providers.
    return PlatformError.systemError({ _tag: "Unknown", module: "FileSystem", method: "readLink" })
  }

  if (
    Predicate.isTagged(reason, "PermissionDenied") ||
    (Predicate.isTagged(reason, "Unknown") && !(reason.method === "readLink" &&
      Predicate.hasProperty(reason.cause, "code") && reason.cause.code === "EINVAL"))
  ) return new GlobFailure(error)

  return protectResource(error)
}

/** @internal */
export const makeGlob = (
  fs: FileSystem.FileSystem,
  readDirectoryEntries = fs.readDirectoryEntries
): FileSystem.FileSystem["glob"] =>
(input, options) => {
  // A walk can probe several entries in each of several directories at once.
  // Take one volume operation at a time within this call. Other callers retain normal admission.
  const gate = Semaphore.makeUnsafe(1)

  const { glob } = FileSystem.make({
    ...fs,
    readDirectoryEntries: (path) => gate.withPermit(Effect.mapError(readDirectoryEntries(path), protectResource)),
    stat: (path) => gate.withPermit(Effect.mapError(fs.stat(path), protectResource)),
    readLink: (path) => gate.withPermit(Effect.mapError(fs.readLink(path), protectReadLink))
  })

  return Effect.mapError(glob(input, options), (e) => e instanceof GlobFailure ? e.original : e)
}
