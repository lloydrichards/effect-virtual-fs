/**
 * Reads bare entry names and their own kinds without following symbolic links.
 * @internal
 * @since 0.9.0
 */
import type * as Vfs from "@effect-vfs/core/VirtualFileSystem"
import * as Effect from "effect/Effect"
import type * as FileSystem from "effect/FileSystem"
import * as Result from "effect/Result"
import { FILE_INFO_TYPE, type FileSystemOperations, textOf } from "./adapterSupport.js"
import { toPlatformError } from "./platformError.js"

/** @internal */
export const makeDirectoryEntries = (caller: FileSystemOperations) => {
  const single = Effect.fnUntraced(function*(entry: Vfs.DirectoryEntry) {
    const name = yield* textOf(entry.name, "readDirectoryEntries")
    const metadata = yield* caller.stat(entry.reference)

    return { name, type: FILE_INFO_TYPE[metadata.kind] }
  })

  return (path: string) =>
    Effect.gen(function*() {
      const listing = yield* caller.readDirectory(path)
      const batch = caller.stat.references

      if (batch === undefined) return yield* Effect.forEach(listing.value, single)
      const entries: Array<FileSystem.DirectoryEntry> = []

      for (let offset = 0; offset < listing.value.length; offset += 16) {
        const group = listing.value.slice(offset, offset + 16)
        const names = yield* Effect.result(Effect.forEach(group, (entry) => textOf(entry.name, "readDirectoryEntries")))

        if (Result.isFailure(names)) {
          // An earlier reference failure takes precedence over a later invalid name.
          for (const entry of group) entries.push(yield* single(entry))
        } else {
          const metadata = yield* batch(group.map((entry) => entry.reference))

          for (const [index, name] of names.success.entries()) {
            const stat = metadata[index]

            if (stat === undefined) return yield* Effect.die(new Error("Missing directory entry metadata"))
            entries.push({ name, type: FILE_INFO_TYPE[stat.kind] })
          }
        }
      }

      return entries
    }).pipe(Effect.mapError((error) => toPlatformError(error, "readDirectoryEntries", path)))
}
