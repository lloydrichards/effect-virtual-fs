import { TreeTransfer } from "@effect-vfs/memory"
import { Effect, type FileSystem, Stream } from "effect"

export const readPackageTree = (host: FileSystem.FileSystem, root: string) =>
  TreeTransfer.fromFileSystem(
    {
      ...host,
      // Prune before TreeTransfer chooses the first path for each hard-linked file.
      readDirectory: (path) =>
        Effect.map(host.readDirectory(path), (names) => names.filter((name) => name !== "node_modules"))
    },
    root,
    { unsupported: "skip", onSkip: () => Effect.void }
  ).pipe(Stream.filter((entry) => entry.kind !== "symlink"))
