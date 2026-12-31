import * as Arr from "effect/Array"
import * as ByteSize from "effect/ByteSize"
import * as Effect from "effect/Effect"
import * as Hex from "effect/encoding/Hex"
import * as HashMap from "effect/HashMap"
import * as Match from "effect/Match"
import * as Option from "effect/Option"
import * as Order from "effect/Order"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import type { Snapshot } from "../Snapshot.js"
import {
  SnapshotChange,
  type SnapshotChangesOptions,
  type SnapshotDelta,
  SnapshotDifference,
  SnapshotNodeKind
} from "../SnapshotDelta.js"
import type { ImageFailure } from "../VfsError.js"
import type { DeltaBudget } from "./budget.js"
import { make as makeBytePath } from "./bytePath.js"
import { bytesOrder, decodeUtf8, sameBytes } from "./bytes.js"
import { CanonicalBase64 } from "./canonicalBase64.js"
import { imageFailure, isEncodingIssue, issueSite } from "./errors.js"
import * as Image from "./image.js"
import * as Merkle from "./merkle.js"
import { StoredMetadata } from "./metadata.js"

import { VfsError } from "../VfsError.js"
import { Paths, State } from "./model.js"
import * as SnapshotDeltaModel from "./snapshotDeltaModel.js"
import { UNCHECKED } from "./tree.js"
import { storedMetadata } from "./volumeState.js"

const { isAttachedBytes, isNameBytes, joinPath, nameBytes, NUL_BYTE, ROOT_PATH, SLASH_BYTE } = Paths

const { byEntryName, getNode, Ino, MAX_INO, payloadOf, ROOT_INO, setNode } = State

type Ino = State.Ino

type Link = State.Link

type Node = State.Node

type VolumeState = State.VolumeState

/** @internal */
export const FORMAT = "effect-vfs-delta"
/** @internal */
export const OPERATION = "snapshotDelta"
const RULE_CHECK = "@effect-vfs/core/deltaRuleCheck"

const Path = CanonicalBase64.Encoded

type Path = typeof Path.Type

// Unchanged payloads come from the base; a new hard link points to the group's first changed path.
const InlineContent = Schema.TaggedStruct("Inline", { bytes: CanonicalBase64.Encoded })

/** @internal */
export const DeltaNode = Schema.TaggedUnion({
  directory: { metadata: StoredMetadata },
  file: { metadata: StoredMetadata, content: Schema.optionalKey(InlineContent) },
  symlink: { metadata: StoredMetadata, target: Schema.optionalKey(CanonicalBase64.Encoded) },
  link: { to: Path }
})

/** @internal */
export type DeltaNode = typeof DeltaNode.Type

/** @internal */
export const Change = Schema.TaggedUnion({
  Added: { path: Path, kind: SnapshotNodeKind, node: DeltaNode },
  Removed: { path: Path, kind: SnapshotNodeKind },
  Updated: {
    path: Path,
    beforeKind: SnapshotNodeKind,
    afterKind: SnapshotNodeKind,
    differences: Schema.Array(SnapshotDifference).check(Schema.isMinLength(1)),
    node: DeltaNode
  }
})

/** @internal */
export type Change = typeof Change.Type

/** @internal */
export const Document = Schema.Struct({
  format: Schema.Literal(FORMAT),
  version: Schema.Literal(1),
  base: CanonicalBase64.Encoded,
  target: CanonicalBase64.Encoded,
  changes: Schema.Array(Change)
})

/** @internal */
export type Document = typeof Document.Type

const VersionProbe = Schema.Struct({
  format: Schema.Literal(FORMAT),
  version: Schema.Unknown
})

const differenceOrder = SnapshotDifference.literals

/** @internal */
export const timestampFields = new Set<SnapshotDifference>(["atimeNs", "mtimeNs", "ctimeNs", "birthtimeNs"])

/** @internal */
export const key = Hex.encode

const validPath = (path: Uint8Array) => {
  if (path[0] !== SLASH_BYTE) return false
  let start = 1

  for (let i = 1; i <= path.length && path.length > 1; i++) {
    if (i === path.length || path[i] === SLASH_BYTE) {
      if (!isNameBytes(path.subarray(start, i))) return false
      start = i + 1
    }
  }

  return true
}

/** @internal */
export const splitNames = (path: Uint8Array): ReadonlyArray<string> => {
  const names: Array<string> = []

  if (path.length === 1) return names
  let start = 1

  for (let i = 1; i <= path.length; i++) {
    if (i === path.length || path[i] === SLASH_BYTE) {
      names.push(key(path.subarray(start, i)))
      start = i + 1
    }
  }

  return names
}

/** @internal */
export const kindOf = (change: Change): SnapshotNodeKind =>
  Change.guards.Updated(change) ? change.afterKind : change.kind

/** @internal */
export const payloadDifference = (kind: SnapshotNodeKind) => (kind === "file" ? "content" : "target")

const changesPayload = (kind: SnapshotNodeKind, differences: ReadonlyArray<SnapshotDifference>) =>
  differences.includes("kind") || differences.includes(payloadDifference(kind))

/** @internal */
export const carriesPayload = (change: Change) =>
  Change.guards.Added(change) ||
  (Change.guards.Updated(change) && changesPayload(change.afterKind, change.differences))

/** @internal */
export const carriedPayload = (node: DeltaNode): Path | undefined =>
  DeltaNode.guards.file(node) ? node.content?.bytes : DeltaNode.guards.symlink(node) ? node.target : undefined

const changesIssue = (changes: ReadonlyArray<Change>): Schema.FilterIssue | undefined => {
  const at = (path: ReadonlyArray<PropertyKey>, issue: string) => ({ path: ["changes", ...path], issue })
  const heads = new Map<Path, SnapshotNodeKind>()
  let previous: Uint8Array | undefined

  for (const [index, change] of changes.entries()) {
    const path = CanonicalBase64.toBytes(change.path)

    if (!validPath(path) || (previous !== undefined && bytesOrder(previous, path) >= 0)) {
      return at([], "changes ascend by path bytes, each a valid path")
    }

    previous = path
    const root = path.length === 1

    if (Change.guards.Removed(change)) {
      if (root) return at([index], "the root is never removed")
      continue
    }

    if (Change.guards.Added(change) && root) return at([index], "the root is never added")

    if (Change.guards.Updated(change)) {
      let last = -1

      for (const field of change.differences) {
        const position = differenceOrder.indexOf(field)

        if (position <= last) {
          return at([index, "differences"], "differences are listed once each in their canonical order")
        }

        last = position
      }

      if (change.differences.includes("kind") !== (change.beforeKind !== change.afterKind)) {
        return at([index, "differences"], "an update lists kind exactly when the kind changes")
      }

      if (root && (change.beforeKind !== "directory" || change.afterKind !== "directory")) {
        return at([index], "the root stays a directory")
      }
    }

    const kind = kindOf(change)
    const node = change.node

    if (DeltaNode.guards.link(node)) {
      if (heads.get(node.to) !== kind) {
        return at([index, "node", "to"], "a link names an earlier change's file or symbolic link of its kind")
      }

      continue
    }

    if (node._tag !== kind) return at([index, "node"], "a node matches its change's kind")

    if (DeltaNode.guards.directory(node)) continue

    if ((carriedPayload(node) !== undefined) !== carriesPayload(change)) {
      return at([index, "node"], "a node carries its payload exactly when the change alters it")
    }

    if (
      DeltaNode.guards.symlink(node) && node.target !== undefined &&
      CanonicalBase64.toBytes(node.target).includes(NUL_BYTE)
    ) {
      return at([index, "node", "target"], "a symbolic link's target holds no NUL")
    }

    heads.set(change.path, kind)
  }
}

const ValidDocument = Document.check(
  Schema.makeFilter((document) => changesIssue(document.changes) ?? true, {
    identifier: "ValidSnapshotDelta",
    [RULE_CHECK]: true
  })
)

const JsonDocument = Schema.fromJsonString(Document)

const Json = Schema.fromJsonString(Schema.Unknown)

const decodeDocument = Schema.decodeUnknownEffect(ValidDocument, { onExcessProperty: "error" })

// Preserve the codec's stable error fields for digest, path, and payload failures.
const failureField = (path: ReadonlyArray<PropertyKey>): string => {
  const [head, , field] = path

  if (head === "base" || head === "target") return "digest"

  if (head === "changes" && path.length === 3 && field === "path") return "changePath"

  if (head === "changes" && field === "node" && (path[3] === "target" || path.at(-1) === "bytes")) return "payload"

  return path.length === 0 ? "document" : path.map(String).join(".")
}

const decodeFailure = (error: Schema.SchemaError) => {
  const site = issueSite(error.issue)
  const rule = site.checks.some((check) => check.annotations?.[RULE_CHECK] === true)

  return rule
    ? imageFailure(OPERATION, "InvalidStructure", { field: site.path.map(String).join("."), cause: error })
    : imageFailure(OPERATION, isEncodingIssue(site) ? "InvalidEncoding" : "InvalidStructure", {
      field: failureField(site.path),
      cause: error
    })
}

const exceeds = (value: number, limit: ByteSize.ByteSize) => ByteSize.isGreaterThan(ByteSize.bytes(value), limit)

/** @internal */
export const validate = (document: Document, limits: DeltaBudget): Result.Result<void, ImageFailure> => {
  const fail = (code: "LimitExceeded" | "InvalidEncoding", field: string) =>
    Result.fail(imageFailure(OPERATION, code, { field }))

  if (document.changes.length > limits.records) return fail("LimitExceeded", "deltaRecords")

  for (const digest of [document.base, document.target]) {
    if (CanonicalBase64.decodedLength(digest) !== Merkle.DIGEST_BYTES) return fail("InvalidEncoding", "digest")
  }

  let decoded = 2 * Merkle.DIGEST_BYTES
  let entries = 0
  let payloadBytes = 0

  for (const change of document.changes) {
    const pathBytes = CanonicalBase64.decodedLength(change.path)
    decoded += pathBytes

    if (Change.guards.Removed(change)) continue

    if (pathBytes > 1) entries++

    if (DeltaNode.guards.link(change.node)) decoded += CanonicalBase64.decodedLength(change.node.to)
    else {
      const payload = carriedPayload(change.node)
      const length = payload === undefined ? 0 : CanonicalBase64.decodedLength(payload)
      decoded += length
      payloadBytes += length
    }
  }

  if (exceeds(decoded, limits.decodedBytes)) return fail("LimitExceeded", "decodedDeltaBytes")

  if (entries > limits.entries) return fail("LimitExceeded", "entries")

  if (exceeds(payloadBytes, limits.outputBytes)) return fail("LimitExceeded", "outputBytes")

  return Result.void
}

/** @internal */
export const baseBudget = (limits: DeltaBudget): Merkle.WalkBudget => ({
  operation: OPERATION,
  records: limits.baseRecords,
  recordsField: "baseRecords",
  entries: limits.entries,
  identityBytes: limits.identityBytes
})

/** @internal */
export const targetBudget = (limits: DeltaBudget): Merkle.WalkBudget => ({
  operation: OPERATION,
  records: limits.targetRecords,
  recordsField: "targetRecords",
  entries: limits.entries,
  identityBytes: limits.identityBytes,
  payloadBytes: { limit: limits.outputBytes, field: "outputBytes" }
})

/** @internal */
export interface Output {
  readonly records: number
  readonly entries: number
  readonly payloadBytes: number
  // Used to distinguish inherited records from records written by this delta.
  readonly written: number
}

// Check target bounds first so applying and diffing report the same limit.
/** @internal */
export const outputIssue = (limits: DeltaBudget, output: Output): Result.Result<void, ImageFailure> => {
  const fail = (field: string) => Result.fail(imageFailure(OPERATION, "LimitExceeded", { field }))

  if (output.records > limits.targetRecords) return fail("targetRecords")

  if (output.entries > limits.entries) return fail("entries")

  if (output.records > limits.outputRecords) return fail("outputRecords")

  if (exceeds(output.payloadBytes, limits.outputBytes)) return fail("outputBytes")

  if (output.records - output.written > limits.inheritedRecords) return fail("inheritedRecords")

  return Result.void
}

/** @internal */
export interface Side {
  readonly value: VolumeState
  readonly identity: Merkle.Identity
  readonly groupOf: ReadonlyMap<string, string>
  readonly firstOf: ReadonlyMap<Ino, Uint8Array>
}

const groupKey = (paths: ReadonlyArray<Uint8Array>) => paths.map(key).join("/")

/** @internal */
export const side = (value: VolumeState, identity: Merkle.Identity): Side => {
  const groupOf = new Map<string, string>()
  const firstOf = new Map<Ino, Uint8Array>()

  for (const [ino, paths] of identity.groups) {
    const group = groupKey(paths)
    firstOf.set(ino, paths[0])

    for (const path of paths) groupOf.set(key(path), group)
  }

  return { value, identity, groupOf, firstOf }
}

const groupAt = (side: Side, pathKey: string) => side.groupOf.get(pathKey) ?? pathKey

/** @internal */
export interface Resolved {
  readonly kind: SnapshotNodeKind
  readonly metadata: StoredMetadata
  readonly payload: Uint8Array | undefined
}

/** @internal */
export const resolve = (node: Node): Resolved => ({
  kind: node.kind,
  metadata: storedMetadata(node.metadata),
  payload: payloadOf(node)
})

/** @internal */
export const differencesOf = (
  before: Node,
  after: Node | Resolved,
  hardLinks: boolean
): ReadonlyArray<SnapshotDifference> =>
  differenceOrder.filter((field) => {
    if (field === "kind") return before.kind !== after.kind

    if (field === "content" || field === "target") {
      return before.kind === after.kind && after.kind !== "directory" && payloadDifference(after.kind) === field &&
        !sameBytes(payloadOf(before), "payload" in after ? after.payload : payloadOf(after))
    }

    if (field === "hardLinks") return hardLinks

    return before.metadata[field] !== after.metadata[field]
  })

/** @internal */
export const encodeNode = (
  node: Node | Resolved,
  { linkTo, differences }: { readonly linkTo?: Path; readonly differences?: ReadonlyArray<SnapshotDifference> }
): DeltaNode => {
  if (linkTo !== undefined) return DeltaNode.cases.link.make({ to: linkTo }, UNCHECKED)

  const { metadata, payload } = "payload" in node ? node : resolve(node)

  if (node.kind !== "directory" && payload === undefined) throw new Error("Missing payload on a file or symlink")

  const bytes = payload !== undefined &&
      (differences === undefined || changesPayload(node.kind, differences))
    ? CanonicalBase64.encode(payload)
    : undefined

  return Match.value(node.kind).pipe(
    Match.when("directory", () => DeltaNode.cases.directory.make({ metadata }, UNCHECKED)),
    Match.when("file", () =>
      DeltaNode.cases.file.make(
        bytes === undefined ? { metadata } : { metadata, content: InlineContent.make({ bytes }, UNCHECKED) },
        UNCHECKED
      )),
    Match.when(
      "symlink",
      () => DeltaNode.cases.symlink.make(bytes === undefined ? { metadata } : { metadata, target: bytes }, UNCHECKED)
    ),
    Match.exhaustive
  )
}

interface Found {
  readonly parent: Ino
  readonly name: string
  readonly node: Node
}

type DirectoryNode = Node & { readonly kind: "directory" }

const lookup = (
  get: (ino: Ino) => Node | undefined,
  path: Uint8Array,
  entriesOf: (directory: DirectoryNode) => ReadonlyMap<string, Ino> = (directory) => directory.entries
): Found | undefined => {
  let parent = ROOT_INO
  let node = get(ROOT_INO)
  let name = ""

  for (const component of splitNames(path)) {
    if (node?.kind !== "directory") return undefined
    const ino = entriesOf(node).get(component)

    if (ino === undefined) return undefined
    parent = node.ino
    name = component
    node = get(ino)
  }

  return node === undefined ? undefined : { parent, name, node }
}

/** @internal */
export const lookupNode = (value: VolumeState, path: Uint8Array): Node | undefined =>
  lookup((ino) => getNode(value, ino), path)?.node

// Equal digests skip a subtree; hard-link groups still need a separate path comparison.
const compare = (base: Side, target: Side): Result.Result<ReadonlyArray<Change>, ImageFailure> => {
  const changes: Array<{ readonly path: Uint8Array; readonly change: Change }> = []
  const listed = new Set<string>()
  const pending: Array<readonly [Uint8Array, Node | undefined, Node | undefined]> = []
  const encode = CanonicalBase64.encode

  const children = (path: Uint8Array, before: Node | undefined, after: Node | undefined) => {
    const names = new Set<string>([
      ...(before?.kind === "directory" ? before.entries.keys() : []),
      ...(after?.kind === "directory" ? after.entries.keys() : [])
    ])

    for (const name of names) {
      const b = before?.kind === "directory" ? before.entries.get(name) : undefined
      const a = after?.kind === "directory" ? after.entries.get(name) : undefined

      pending.push([
        joinPath(path, nameBytes(name)),
        b === undefined ? undefined : getNode(base.value, b),
        a === undefined ? undefined : getNode(target.value, a)
      ])
    }
  }

  const deltaNode = (path: Uint8Array, node: Node, differences?: ReadonlyArray<SnapshotDifference>) => {
    const first = target.firstOf.get(node.ino)

    if (node.kind !== "directory" && first !== undefined && !sameBytes(first, path)) {
      return encodeNode(node, { linkTo: encode(first) })
    }

    return encodeNode(node, differences === undefined ? {} : { differences })
  }

  const updated = (path: Uint8Array, before: Node, after: Node, differences: ReadonlyArray<SnapshotDifference>) =>
    changes.push({
      path,
      change: Change.cases.Updated.make({
        path: encode(path),
        beforeKind: before.kind,
        afterKind: after.kind,
        differences,
        node: deltaNode(path, after, differences)
      }, UNCHECKED)
    })

  pending.push([ROOT_PATH, getNode(base.value, ROOT_INO), getNode(target.value, ROOT_INO)])

  while (true) {
    const next = pending.pop()

    if (next === undefined) break
    const [path, before, after] = next
    const pathKey = key(path)

    if (base.groupOf.has(pathKey) || target.groupOf.has(pathKey)) listed.add(pathKey)

    if (before === undefined && after !== undefined) {
      changes.push({
        path,
        change: Change.cases.Added.make(
          { path: encode(path), kind: after.kind, node: deltaNode(path, after) },
          UNCHECKED
        )
      })
      children(path, undefined, after)
    } else if (before !== undefined && after === undefined) {
      changes.push({ path, change: Change.cases.Removed.make({ path: encode(path), kind: before.kind }, UNCHECKED) })
      children(path, before, undefined)
    } else if (before !== undefined && after !== undefined) {
      const same = sameBytes(base.identity.digests.get(before.ino), target.identity.digests.get(after.ino))
      const hardLinks = groupAt(base, pathKey) !== groupAt(target, pathKey)

      if (same && !hardLinks) continue
      const differences = differencesOf(before, after, hardLinks)

      if (differences.length > 0) updated(path, before, after, differences)

      if (!same) children(path, before, after)
    }
  }

  for (const s of [base, target]) {
    for (const paths of s.identity.groups.values()) {
      for (const path of paths) {
        const pathKey = key(path)

        if (listed.has(pathKey)) continue
        listed.add(pathKey)

        if (groupAt(base, pathKey) === groupAt(target, pathKey)) continue
        const before = lookupNode(base.value, path)
        const after = lookupNode(target.value, path)

        if (before === undefined || after === undefined) {
          return Result.fail(imageFailure(OPERATION, "InvalidStructure", { field: "hardLinks" }))
        }

        updated(path, before, after, ["hardLinks"])
      }
    }
  }

  return Result.succeed(changes.sort(Order.mapInput(bytesOrder, (entry) => entry.path)).map(({ change }) => change))
}

/** @internal */
export const getDocument = (delta: SnapshotDelta): Effect.Effect<Document, ImageFailure> =>
  Effect.suspend(() => {
    const value = SnapshotDeltaModel.value(delta)

    return value !== undefined && Schema.is(Document)(value)
      ? Effect.succeed(value)
      : Effect.fail(imageFailure(OPERATION, "InvalidStructure", { field: "delta" }))
  })

/** @internal */
export interface Folded extends Output {
  readonly value: VolumeState
  // Includes ancestors whose digests must be recomputed.
  readonly dirty: ReadonlySet<Ino>
  readonly removed: ReadonlySet<Ino>
  readonly groups: Merkle.Identity["groups"]
}

interface Placed {
  readonly index: number
  readonly change: Change
  readonly path: Uint8Array
  readonly pathKey: string
}

// Detach deepest paths first, then attach from the root. Check each claimed change against the base: a matching
// target digest alone cannot detect unreachable children or forged hard-link groups.
/** @internal */
export const fold = (
  base: VolumeState,
  identity: Merkle.Identity,
  document: Document
): Result.Result<Folded, ImageFailure> => {
  const fail = (index: number, field?: string) =>
    Result.fail(
      imageFailure(OPERATION, "InvalidStructure", {
        field: field === undefined ? `changes.${index}` : `changes.${index}.${field}`
      })
    )

  const revision = base.revision + 1n
  const inodes = HashMap.beginMutation(base.inodes)
  let nextInode = base.nextInode
  let entries = base.entries
  let usedBytes = base.usedBytes
  let records = identity.records
  let payloadBytes = identity.payloadBytes
  let written = 0
  const drafts = new Map<Ino, Map<string, Ino>>()
  const dirty = new Set<Ino>()
  const removed = new Set<Ino>()
  const created = new Map<Ino, Arr.NonEmptyArray<Uint8Array>>()

  const get = (ino: Ino) => Option.getOrUndefined(HashMap.get(inodes, ino))

  const put = (ino: Ino, node: Node | undefined) => {
    if (node === undefined) HashMap.remove(inodes, ino)
    else setNode(inodes, node)
  }

  const entriesOf = (directory: DirectoryNode) => drafts.get(directory.ino) ?? directory.entries

  const editable = (directory: Ino) => {
    let draft = drafts.get(directory)

    if (draft === undefined) {
      const node = get(directory)
      draft = new Map(node?.kind === "directory" ? node.entries : [])
      drafts.set(directory, draft)
    }

    dirty.add(directory)

    return draft
  }

  const placed: ReadonlyArray<Placed> = document.changes.map((change, index) => {
    const path = CanonicalBase64.toBytes(change.path)

    return { index, change, path, pathKey: key(path) }
  })

  const changed = new Map(placed.map(({ change, pathKey }) => [pathKey, change]))
  const before = new Map<string, Found>()

  for (const { change, index, path, pathKey } of placed) {
    if (Change.guards.Added(change)) continue
    const found = lookup((ino) => getNode(base, ino), path)

    if (found?.node.kind !== (Change.guards.Updated(change) ? change.beforeKind : change.kind)) return fail(index)
    before.set(pathKey, found)

    // Reject partial removal of hard links or directory contents.
    for (const member of identity.groups.get(found.node.ino) ?? []) {
      const other = changed.get(key(member))

      if (other === undefined || Change.guards.Added(other)) return fail(index)
    }

    if (found.node.kind === "directory" && (Change.guards.Removed(change) || kindOf(change) !== "directory")) {
      for (const name of found.node.entries.keys()) {
        const child = changed.get(key(joinPath(path, nameBytes(name))))

        if (child === undefined || !Change.guards.Removed(child)) return fail(index)
      }
    }
  }

  const inPlace = (change: Change) =>
    Change.guards.Updated(change) && change.beforeKind === "directory" && change.afterKind === "directory"

  for (let index = placed.length - 1; index >= 0; index--) {
    const { change, pathKey } = Arr.getUnsafe(placed, index)

    if (Change.guards.Added(change) || inPlace(change)) continue
    const found = before.get(pathKey)

    if (found === undefined) return fail(index)
    const { name, node, parent } = found
    editable(parent).delete(name)
    entries--
    const current = get(node.ino)

    if (current === undefined) continue

    if (current.kind === "directory") {
      put(current.ino, undefined)
      removed.add(current.ino)
      records--
      continue
    }

    const links = current.links.filter((link) => !(link.parent === parent && link.name === name))

    if (links.length > 0) {
      put(current.ino, { ...current, links, metadata: { ...current.metadata, nlink: links.length } })
      continue
    }

    const size = current.kind === "file" ? current.data.length : current.target.length
    put(current.ino, undefined)
    removed.add(current.ino)
    records--
    payloadBytes -= size
    usedBytes -= BigInt(size)
  }

  const after = new Map<string, Ino>()

  for (const { change, index, path, pathKey } of placed) {
    if (Change.guards.Removed(change)) continue
    const node = change.node

    if (!DeltaNode.guards.link(node)) written++

    if (inPlace(change)) {
      const found = before.get(pathKey)
      const current = found === undefined ? undefined : get(found.node.ino)

      if (current?.kind !== "directory" || !DeltaNode.guards.directory(node)) return fail(index)
      put(current.ino, { ...current, metadata: { ...current.metadata, ...node.metadata }, revision })
      dirty.add(current.ino)
      after.set(pathKey, current.ino)
      continue
    }

    const name = splitNames(path).at(-1)

    if (name === undefined) return fail(index)
    const parentPath = path.subarray(0, Math.max(1, path.length - name.length / 2 - 1))
    const parent = lookup(get, parentPath, entriesOf)?.node

    if (parent?.kind !== "directory") {
      return Result.fail(imageFailure(OPERATION, "InvalidStructure", { field: "parent" }))
    }

    const draft = editable(parent.ino)

    if (draft.has(name)) return fail(index)
    const link: Link = { parent: parent.ino, name }
    let ino: Ino

    if (DeltaNode.guards.link(node)) {
      const head = after.get(key(CanonicalBase64.toBytes(node.to)))
      const target = head === undefined ? undefined : get(head)

      if (target === undefined || target.kind === "directory") return fail(index)
      ino = target.ino
      const links = [...target.links, link]
      put(ino, { ...target, links, metadata: { ...target.metadata, nlink: links.length } })
      created.get(ino)?.push(path)
    } else {
      if (nextInode > MAX_INO) return Result.fail(imageFailure(OPERATION, "LimitExceeded", { field: "inodes" }))
      ino = nextInode
      nextInode = Ino(nextInode + 1)
      const numbered = { ...node.metadata, ino: BigInt(ino) }

      if (DeltaNode.guards.directory(node)) {
        const metadata = { ...numbered, kind: "directory" as const, nlink: 2, size: 0n }
        put(ino, { kind: "directory", ino, parent: parent.ino, name, entries: new Map(), metadata, revision })
      } else {
        const carried = carriedPayload(node)
        const kept = before.get(pathKey)?.node

        const bytes = carried !== undefined
          ? CanonicalBase64.toBytes(carried)
          : kept === undefined
          ? undefined
          : payloadOf(kept)

        if (bytes === undefined) return fail(index)
        const counted = { ...numbered, kind: node._tag, nlink: 1, size: BigInt(bytes.length) }

        put(
          ino,
          DeltaNode.guards.file(node)
            ? { kind: "file", ino, data: bytes, links: [link], metadata: counted, revision }
            : { kind: "symlink", ino, target: bytes, links: [link], metadata: counted, revision }
        )
        payloadBytes += bytes.length
        usedBytes += BigInt(bytes.length)
      }

      records++
      created.set(ino, [path])
      dirty.add(ino)
    }

    draft.set(name, ino)
    entries++
    after.set(pathKey, ino)
  }

  const baseGroup = (ino: Ino, pathKey: string) => {
    const paths = identity.groups.get(ino)

    return paths === undefined ? pathKey : groupKey(paths)
  }

  const targetGroup = (ino: Ino, pathKey: string) => {
    const paths = created.get(ino)

    return paths === undefined || paths.length < 2 ? pathKey : groupKey([...paths].sort(bytesOrder))
  }

  for (const { change, index, pathKey } of placed) {
    if (!Change.guards.Updated(change)) continue
    const was = before.get(pathKey)?.node
    const ino = after.get(pathKey)
    const now = ino === undefined ? undefined : get(ino)

    if (was === undefined || now === undefined) return fail(index)
    const found = differencesOf(was, now, baseGroup(was.ino, pathKey) !== targetGroup(now.ino, pathKey))

    if (found.length !== change.differences.length || found.some((field, at) => field !== change.differences[at])) {
      return fail(index, "differences")
    }
  }

  for (const [ino, draft] of drafts) {
    const node = get(ino)

    if (node?.kind !== "directory") continue
    const sorted = [...draft].sort(byEntryName)
    const subdirectories = sorted.filter(([, child]) => get(child)?.kind === "directory").length
    const metadata = { ...node.metadata, nlink: 2 + subdirectories }
    put(ino, { ...node, entries: new Map(sorted), metadata, revision })
  }

  for (const ino of dirty) {
    let node = get(ino)

    if (node === undefined) dirty.delete(ino)

    while (node !== undefined && node.ino !== ROOT_INO) {
      const parent: Ino | undefined = node.kind === "directory" ? node.parent : node.links[0]?.parent

      if (parent === undefined) return Result.fail(imageFailure(OPERATION, "InvalidStructure", { field: "parent" }))
      dirty.add(node.ino)

      if (dirty.has(parent)) break
      dirty.add(parent)
      node = get(parent)
    }
  }

  const groups = new Map<Ino, Arr.NonEmptyReadonlyArray<Uint8Array>>()

  for (const [ino, paths] of identity.groups) if (get(ino) !== undefined) groups.set(ino, paths)

  for (const [ino, paths] of created) if (paths.length > 1) groups.set(ino, Arr.sort(paths, bytesOrder))

  const value: VolumeState = {
    inodes: HashMap.endMutation(inodes),
    open: new Map(),
    nextInode,
    revision: placed.length === 0 ? base.revision : revision,
    entries,
    usedBytes
  }

  return Result.succeed({ value, dirty, removed, groups, records, entries, payloadBytes, written })
}

// Reuse base digests for untouched nodes, but charge the meter for the whole target.
/** @internal */
export const foldedIdentity = Effect.fnUntraced(function*(
  base: VolumeState,
  folded: Folded,
  identity: Merkle.Identity,
  limits: DeltaBudget
) {
  const digests = new Map<Ino, Uint8Array>()
  const measure = Merkle.meter(targetBudget(limits))
  let inherited = identity.nodeBytes

  for (const ino of new Set([...folded.dirty, ...folded.removed])) {
    const was = identity.digests.has(ino) ? getNode(base, ino) : undefined

    if (was !== undefined) inherited -= Merkle.nodeBytes(was)
  }

  yield* measure.charge(inherited)
  const digestOf = (ino: Ino) => digests.get(ino) ?? identity.digests.get(ino)
  const nodes: Array<Node> = []

  for (const ino of folded.dirty) {
    const node = getNode(folded.value, ino)

    if (node === undefined) return yield* imageFailure(OPERATION, "InvalidStructure", { field: "changes" })
    nodes.push(node)
  }

  const depths = new Map<Ino, number>([[ROOT_INO, 0]])

  const depth = (node: DirectoryNode): number => {
    const chain: Array<Ino> = []
    let current: Node | undefined = node

    while (current?.kind === "directory" && !depths.has(current.ino)) {
      chain.push(current.ino)
      current = getNode(folded.value, current.parent)
    }

    let found = current === undefined ? -1 : depths.get(current.ino) ?? -1

    for (const ino of chain.reverse()) depths.set(ino, ++found)

    return found
  }

  const directories = nodes.filter((node): node is DirectoryNode => node.kind === "directory")

  // Digest children before their directories.
  const ordered = [
    ...nodes.filter((node) => node.kind !== "directory"),
    ...directories.sort(Order.flip(Order.mapInput(Order.Number, depth)))
  ]

  for (const node of ordered) digests.set(node.ino, yield* Merkle.nodeDigest(node, digestOf, measure))

  return yield* Merkle.identityDigest(digestOf(ROOT_INO), folded.groups.values(), measure)
})

const verify = Effect.fnUntraced(function*(base: Snapshot, document: Document, limits: DeltaBudget) {
  yield* Effect.fromResult(validate(document, limits))
  const value = yield* Image.valueOf(base)
  const identity = yield* Merkle.identify(value, baseBudget(limits))

  return yield* verifyValidated(value, identity, document, limits)
})

// Verify a document against a base whose identity is already known; returns the folded target value.
/** @internal */
export const verifyWith = Effect.fnUntraced(function*(
  value: VolumeState,
  identity: Merkle.Identity,
  document: Document,
  limits: DeltaBudget
) {
  yield* Effect.fromResult(validate(document, limits))

  return yield* verifyValidated(value, identity, document, limits)
})

const verifyValidated = Effect.fnUntraced(function*(
  value: VolumeState,
  identity: Merkle.Identity,
  document: Document,
  limits: DeltaBudget
) {
  if (!sameBytes(identity.digest, CanonicalBase64.toBytes(document.base))) {
    return yield* new VfsError({ code: "BaseMismatch", operation: OPERATION })
  }

  const folded = yield* Effect.fromResult(fold(value, identity, document))
  yield* Effect.fromResult(outputIssue(limits, folded))

  if (!sameBytes(yield* foldedIdentity(value, folded, identity, limits), CanonicalBase64.toBytes(document.target))) {
    return yield* imageFailure(OPERATION, "InvalidStructure", { field: "changes" })
  }

  return folded.value
})

/** @internal */
export const diffSnapshots = Effect.fnUntraced(function*(base: Snapshot, target: Snapshot, limits: DeltaBudget) {
  const baseValue = yield* Image.valueOf(base)
  const targetValue = yield* Image.valueOf(target)
  const before = side(baseValue, yield* Merkle.identify(baseValue, baseBudget(limits)))
  const after = side(targetValue, yield* Merkle.identify(targetValue, targetBudget(limits)))
  const document = yield* Effect.fromResult(diffIdentified(before, after, limits))

  return SnapshotDeltaModel.make(document)
})

/** @internal */
export const diffIdentified = (before: Side, after: Side, limits: DeltaBudget) => {
  const compared = compare(before, after)

  if (Result.isFailure(compared)) return Result.fail(compared.failure)
  const changes = compared.success

  if (changes.length > limits.records) {
    return Result.fail(imageFailure(OPERATION, "LimitExceeded", { field: "deltaRecords" }))
  }

  const written = changes.filter((change) => !Change.guards.Removed(change) && !DeltaNode.guards.link(change.node))
  const output = outputIssue(limits, { ...after.identity, entries: after.value.entries, written: written.length })

  if (Result.isFailure(output)) return Result.fail(output.failure)

  const document: Document = {
    format: FORMAT,
    version: 1,
    base: CanonicalBase64.encode(before.identity.digest),
    target: CanonicalBase64.encode(after.identity.digest),
    changes
  }

  return Result.map(validate(document, limits), () => document)
}

const [AddedSummary, RemovedSummary, UpdatedSummary] = SnapshotChange.members

const publicChange = (change: Change, options: SnapshotChangesOptions): SnapshotChange | undefined => {
  const path = makeBytePath(CanonicalBase64.toBytes(change.path))

  if (Change.guards.Added(change)) return Object.freeze(AddedSummary.make({ path, kind: change.kind }, UNCHECKED))

  if (Change.guards.Removed(change)) {
    return Object.freeze(RemovedSummary.make({ path, kind: change.kind }, UNCHECKED))
  }

  const differences = change.differences.filter((field) =>
    options.includeTimestamps === true || !timestampFields.has(field)
  )

  if (differences.length === 0) return undefined

  return Object.freeze(UpdatedSummary.make({
    path,
    beforeKind: change.beforeKind,
    afterKind: change.afterKind,
    differences: Object.freeze(differences)
  }, UNCHECKED))
}

/** @internal */
export const inspectSnapshotDelta = Effect.fnUntraced(
  function*(base: Snapshot, delta: SnapshotDelta, options: SnapshotChangesOptions, limits: DeltaBudget) {
    const document = yield* getDocument(delta)
    yield* verify(base, document, limits)
    const output: Array<SnapshotChange> = []

    for (const change of document.changes) {
      const shown = publicChange(change, options)

      if (shown !== undefined) output.push(shown)
    }

    return Object.freeze(output)
  }
)

/** @internal */
export const applySnapshotDelta = Effect.fnUntraced(
  function*(base: Snapshot, delta: SnapshotDelta, limits: DeltaBudget) {
    return Image.make(yield* verify(base, yield* getDocument(delta), limits))
  }
)

const encoder = new TextEncoder()

/** @internal */
export const encodeSnapshotDelta = Effect.fnUntraced(function*(delta: SnapshotDelta, limits: DeltaBudget) {
  const document = yield* getDocument(delta)
  yield* Effect.fromResult(validate(document, limits))

  const text = yield* Schema.encodeEffect(JsonDocument)(document).pipe(
    Effect.mapError((cause) => imageFailure(OPERATION, "InvalidStructure", { cause }))
  )

  const bytes = encoder.encode(text)

  if (exceeds(bytes.length, limits.encodedBytes)) {
    return yield* imageFailure(OPERATION, "LimitExceeded", { field: "encodedBytes" })
  }

  return bytes
})

/** @internal */
export const decodeSnapshotDelta = Effect.fnUntraced(function*(input: Uint8Array, limits: DeltaBudget) {
  if (!isAttachedBytes(input)) {
    return yield* imageFailure(OPERATION, "InvalidEncoding")
  }

  if (exceeds(input.byteLength, limits.encodedBytes)) {
    return yield* imageFailure(OPERATION, "LimitExceeded", { field: "encodedBytes" })
  }

  const text = yield* decodeUtf8(input, (cause) => imageFailure(OPERATION, "InvalidEncoding", { cause }))

  const value = yield* Schema.decodeEffect(Json)(text).pipe(
    Effect.mapError((cause) => imageFailure(OPERATION, "InvalidEncoding", { cause }))
  )

  const version = Schema.decodeUnknownResult(VersionProbe)(value)

  if (Result.isSuccess(version) && version.success.version !== 1) {
    return yield* imageFailure(OPERATION, "UnsupportedVersion")
  }

  const document = yield* Effect.mapError(decodeDocument(value), decodeFailure)
  yield* Effect.fromResult(validate(document, limits))

  return SnapshotDeltaModel.make(document)
})
