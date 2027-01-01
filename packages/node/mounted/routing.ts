import * as Predicate from "effect/Predicate"
import type { VirtualFileSystem } from "node:vfs"

// The pinned Node runtime exposes both methods, but @types/node 26.6.12 omits them.
export interface Mountable extends VirtualFileSystem {
  mount(): string
  unmount(): void
}

export function checkRouting(routing: VirtualFileSystem): asserts routing is Mountable {
  if (
    !Predicate.hasProperty(routing, "mount") || !Predicate.isFunction(routing.mount) ||
    !Predicate.hasProperty(routing, "unmount") || !Predicate.isFunction(routing.unmount)
  ) throw new TypeError("Expected Node VFS mount and unmount methods")
}
