import * as Arr from "effect/Array"
import * as Data from "effect/Data"
import * as Effect from "effect/Effect"
import * as Order from "effect/Order"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import { Order as bytePathOrder } from "../BytePath.js"
import type { Snapshot } from "../Snapshot.js"
import {
  type MergeConflict,
  type MergeConflictReason,
  type MergeResolution,
  MergeSideChange,
  MergeTake,
  type SnapshotDelta,
  type SnapshotDifference,
  type SnapshotNodeKind
} from "../SnapshotDelta.js"
import type { DeltaBudget } from "./budget.js"
import { getBytes, make as makeBytePath } from "./bytePath.js"
import { bytesOrder, sameBytes } from "./bytes.js"
import { CanonicalBase64 } from "./canonicalBase64.js"
import { imageFailure } from "./errors.js"
import * as Image from "./image.js"
import * as Merkle from "./merkle.js"
import type { StoredMetadata } from "./metadata.js"
import { Errors, State } from "./model.js"
import {
  collectGroups,
  type LocalNodes,
  localNodes,
  OVERLAY_OPERATION,
  prepareCapture,
  type PreparedCapture,
  type RenameGroup
} from "./overlayMergeLineage.js"
import * as Delta from "./snapshotDelta.js"
import * as SnapshotDeltaModel from "./snapshotDeltaModel.js"
import { UNCHECKED } from "./tree.js"
import type { MergeCapture } from "./virtualFileSystem.js"
import { storedMetadata } from "./volumeState.js"

const argumentFailure = Errors.argumentFailure

const { getNode, payloadOf } = State

type Ino = State.Ino

type Node = State.Node

type VolumeState = State.VolumeState

const OPERATION = "mergeSnapshotDeltas"

type Change = Delta.Change

type Take = MergeTake

const isMergeTake = Schema.is(MergeTake)

type Side = "ours" | "theirs"

const SIDES: ReadonlyArray<Side> = ["ours", "theirs"]

const other = (side: Side): Side => (side === "ours" ? "theirs" : "ours")

// Path keys are the hex of the raw path bytes, so their lexicographic order is the byte order of the paths and every
// path beneath a directory shares the directory's key followed by the hex of "/".
const SLASH_HEX = "2f"
const ROOT_KEY = SLASH_HEX
const AFTER_SLASH_HEX = "2g"

const METADATA_FIELDS = ["mode", "uid", "gid"] as const
const TIME_FIELDS = ["atimeNs", "mtimeNs", "ctimeNs", "birthtimeNs"] as const

type TimeField = (typeof TIME_FIELDS)[number]

type Mutable<T> = { -readonly [K in keyof T]: T[K] }

const isTimeField = (field: SnapshotDifference): field is TimeField => Delta.timestampFields.has(field)

// A node as a side leaves it, without the names that reach it.
interface Resolved {
  readonly kind: SnapshotNodeKind
  readonly metadata: StoredMetadata
  // Undefined for directories.
  readonly payload: Uint8Array | undefined
}

const resolve = (node: Node): Resolved => ({
  kind: node.kind,
  metadata: storedMetadata(node.metadata),
  payload: payloadOf(node)
})

const sameMetadata = (left: Resolved, right: Resolved) =>
  METADATA_FIELDS.every((field) => left.metadata[field] === right.metadata[field])

// Equal apart from timestamps, which never dispute anything.
const sameNode = (left: Resolved, right: Resolved) =>
  left.kind === right.kind && sameMetadata(left, right) && sameBytes(left.payload, right.payload)

const maxTime = (left: bigint, right: bigint) => (left > right ? left : right)

// The names of one node in a side's final tree, with the node itself. Side-local inode numbers identify classes.
interface Class {
  readonly ino: Ino
  readonly names: ReadonlyArray<string>
  readonly node: Resolved
}

interface Input {
  readonly side: Side
  readonly state: VolumeState
  readonly changes: ReadonlyMap<string, Change>
  readonly paths: ReadonlyMap<string, Uint8Array>
  readonly sorted: ReadonlyArray<string>
  // All changed names of the same file or symlink share one class.
  readonly classAt: ReadonlyMap<string, Class>
  readonly classes: ReadonlyArray<Class>
  // Directories the side removed or replaced by another kind, as path keys.
  readonly eliminated: ReadonlyArray<string>
}

interface Base {
  readonly value: VolumeState
  readonly identity: Merkle.Identity
  readonly side: Delta.Side
  readonly pathOf: (pathKey: string) => Uint8Array
  readonly nodeAt: (pathKey: string) => Node | undefined
  readonly touched: ReadonlyMap<Ino, Class>
}

interface ConflictRecord {
  readonly pathKey: string
  readonly reason: MergeConflictReason
  // What to report for a side that acted at another path, such as the directory it removed above this one.
  readonly sides?: { readonly [K in Side]?: Change }
}

interface Scope {
  readonly paths: Set<string>
  readonly records: Array<ConflictRecord>
  // The record paths, for constant-time deduplication when scopes merge.
  readonly recorded: Set<string>
}

// What a path finally holds when nothing disputes it.
type Decision = Data.TaggedEnum<{
  // A node shared by every path of one lineage; the lineage id groups them at emission.
  Node: { readonly lineage: string; readonly node: Resolved }
  Removed: {}
}>

const Decision = Data.taggedEnum<Decision>()

const { Unchanged, Added, Removed, Updated } = MergeSideChange.cases

const sideChange = (change: Change | undefined): MergeSideChange => {
  if (change === undefined) return Unchanged.make({}, UNCHECKED)

  return Delta.Change.match(change, {
    Added: ({ kind }): MergeSideChange => Added.make({ kind }, UNCHECKED),
    Removed: ({ kind }): MergeSideChange => Removed.make({ kind }, UNCHECKED),
    Updated: ({ beforeKind, afterKind, differences }): MergeSideChange => {
      const meaningful = differences.filter((field) => !isTimeField(field))

      return meaningful.length === 0
        ? Unchanged.make({}, UNCHECKED)
        : Updated.make({ beforeKind, afterKind, differences: meaningful }, UNCHECKED)
    }
  })
}

const isTimestampsOnly = (change: Change) =>
  Delta.Change.guards.Updated(change) && change.differences.every(isTimeField)

const hasKindChange = (change: Change) => Delta.Change.guards.Updated(change) && change.differences.includes("kind")

const bisect = (sorted: ReadonlyArray<string>, key: string) => {
  let low = 0
  let high = sorted.length

  while (low < high) {
    const middle = (low + high) >>> 1

    if (Arr.getUnsafe(sorted, middle) < key) low = middle + 1
    else high = middle
  }

  return low
}

// The keys strictly beneath a directory, as a contiguous slice of a sorted key list.
const beneath = (sorted: ReadonlyArray<string>, root: string): ReadonlyArray<string> => {
  if (root === ROOT_KEY) return sorted.filter((key) => key !== ROOT_KEY)
  const prefix = root + SLASH_HEX

  return sorted.slice(bisect(sorted, prefix), bisect(sorted, root + AFTER_SLASH_HEX))
}

const isBeneath = (pathKey: string, root: string) =>
  root === ROOT_KEY ? pathKey !== ROOT_KEY : pathKey.startsWith(root + SLASH_HEX)

const lookupNode = (value: VolumeState, path: Uint8Array): Node | undefined =>
  Delta.lookup((ino) => getNode(value, ino), Delta.valueEntries, path)?.node

const indexSide = (side: Side, document: Delta.Document, state: VolumeState, base: VolumeState): Input => {
  const changes = new Map<string, Change>()
  const paths = new Map<string, Uint8Array>()
  const members = new Map<Ino, { names: Array<string>; node: Node }>()
  const eliminated: Array<string> = []

  for (const change of document.changes) {
    const path = CanonicalBase64.toBytes(change.path)
    const pathKey = Delta.key(path)
    changes.set(pathKey, change)
    paths.set(pathKey, path)
    const before = lookupNode(base, path)
    const after = Delta.Change.guards.Removed(change) ? undefined : lookupNode(state, path)

    if (before?.kind === "directory" && after?.kind !== "directory") eliminated.push(pathKey)

    if (after === undefined || after.kind === "directory") continue
    const group = members.get(after.ino) ?? { names: [], node: after }
    group.names.push(pathKey)
    members.set(after.ino, group)
  }

  const sorted = Arr.sort(paths.keys(), Order.String)
  const classes: Array<Class> = []
  const classAt = new Map<string, Class>()

  for (const [ino, group] of members) {
    const cls = { ino, names: Arr.sort(group.names, Order.String), node: resolve(group.node) }
    classes.push(cls)

    for (const name of cls.names) classAt.set(name, cls)
  }

  return { side, state, changes, paths, sorted, classAt, classes, eliminated: Arr.sort(eliminated, Order.String) }
}

const indexBase = (
  value: VolumeState,
  identity: Merkle.Identity,
  inputs: ReadonlyArray<Input>,
  explicitPaths?: ReadonlyMap<string, Uint8Array>
): Base => {
  const nodes = new Map<string, Node | undefined>()
  const paths = new Map(explicitPaths)

  for (const input of inputs) for (const [pathKey, path] of input.paths) paths.set(pathKey, path)

  for (const group of identity.groups.values()) for (const path of group) paths.set(Delta.key(path), path)

  const nodeAt = (pathKey: string) => {
    if (nodes.has(pathKey)) return nodes.get(pathKey)
    const path = paths.get(pathKey)
    const node = path === undefined ? undefined : lookupNode(value, path)
    nodes.set(pathKey, node)

    return node
  }

  // Only verified changes, base aliases and explicit rename paths enter the merge.
  const pathOf = (pathKey: string) => {
    const path = paths.get(pathKey)

    if (path === undefined) throw new Error("Missing path in the verified merge index")

    return path
  }

  const touched = new Map<Ino, Class>()

  for (const input of inputs) {
    for (const pathKey of input.sorted) {
      const node = nodeAt(pathKey)

      if (node === undefined || node.kind === "directory" || touched.has(node.ino)) continue
      const group = identity.groups.get(node.ino)
      const names = group === undefined ? [pathKey] : Arr.sort(group.map(Delta.key), Order.String)
      touched.set(node.ino, { ino: node.ino, names, node: resolve(node) })
    }
  }

  return { value, identity, side: Delta.side(value, identity), pathOf, nodeAt, touched }
}

interface Combined {
  readonly node: Resolved
  readonly clashes: ReadonlyArray<SnapshotDifference>
}

// Combine what two sides made of one base node, field by field. A field both sides set to different values is a
// clash; timestamps never clash and take the later value. A side that left the node alone passes the base.
const combine = (before: Resolved, ours: Resolved, theirs: Resolved): Combined => {
  const clashes: Array<SnapshotDifference> = []
  const metadata: Mutable<StoredMetadata> = { ...before.metadata }

  for (const field of METADATA_FIELDS) {
    const inO = ours.metadata[field] !== before.metadata[field]
    const inT = theirs.metadata[field] !== before.metadata[field]

    if (inO && inT && ours.metadata[field] !== theirs.metadata[field]) clashes.push(field)
    metadata[field] = inO ? ours.metadata[field] : inT ? theirs.metadata[field] : before.metadata[field]
  }

  for (const field of TIME_FIELDS) {
    const inO = ours.metadata[field] !== before.metadata[field]
    const inT = theirs.metadata[field] !== before.metadata[field]
    metadata[field] = inO && inT
      ? maxTime(ours.metadata[field], theirs.metadata[field])
      : inO
      ? ours.metadata[field]
      : inT
      ? theirs.metadata[field]
      : before.metadata[field]
  }

  const inO = !sameBytes(ours.payload, before.payload)
  const inT = !sameBytes(theirs.payload, before.payload)

  if (inO && inT && !sameBytes(ours.payload, theirs.payload)) clashes.push(Delta.payloadDifference(before.kind))
  const payload = inO ? ours.payload : inT ? theirs.payload : before.payload

  return { node: { kind: before.kind, metadata, payload }, clashes }
}

// Two nodes both sides wrote afresh agree when everything but their timestamps matches.
const combineFresh = (ours: Resolved, theirs: Resolved): Resolved | undefined => {
  if (!sameNode(ours, theirs)) return undefined
  const metadata: Mutable<StoredMetadata> = { ...ours.metadata }

  for (const field of TIME_FIELDS) metadata[field] = maxTime(ours.metadata[field], theirs.metadata[field])

  return { ...ours, metadata }
}

// How one side left a base node: untouched, gone, split so that no class can claim it, or one class of names.
type View = Data.TaggedEnum<{
  Untouched: {}
  Removed: {}
  Ambiguous: {}
  Kept: { readonly class: Class }
}>

const View = Data.taggedEnum<View>()

const sameNames = (left: ReadonlyArray<string>, right: ReadonlyArray<string>) =>
  left.length === right.length && left.every((name, index) => name === right[index])

const isSubset = (left: ReadonlyArray<string>, right: ReadonlySet<string>) => left.every((name) => right.has(name))

const mergeNames = (
  base: ReadonlyArray<string>,
  ours: ReadonlyArray<string>,
  theirs: ReadonlyArray<string>
): Result.Result<ReadonlyArray<string>, "HardLinkGroupDiverged"> => {
  if (sameNames(ours, base)) return Result.succeed(theirs)

  if (sameNames(theirs, base) || sameNames(ours, theirs)) return Result.succeed(ours)

  const baseSet = new Set(base)

  // Both sides only unlinked names; the removals add up.
  return isSubset(ours, baseSet) && isSubset(theirs, baseSet)
    ? Result.succeed(ours.filter((name) => theirs.includes(name)))
    : Result.fail("HardLinkGroupDiverged")
}

// Union-find over base inodes that any side's class ties together.
const components = (base: Base, inputs: ReadonlyArray<Input>) => {
  const parent = new Map<Ino, Ino>()

  const find = (ino: Ino): Ino => {
    let root = ino

    while (true) {
      const next = parent.get(root)

      if (next === undefined || next === root) return root
      root = next
    }
  }

  const union = (left: Ino, right: Ino) => {
    const a = find(left)
    const b = find(right)

    if (a !== b) parent.set(a, b)
  }

  for (const ino of base.touched.keys()) parent.set(ino, ino)

  // Every name a class holds ties that class's base nodes together, and a name two sides give to different nodes
  // ties those nodes too, so a conflict on any of them keeps all of them at base.
  const byName = new Map<string, Ino>()

  for (const input of inputs) {
    for (const cls of input.classes) {
      const inodes = cls.names.flatMap((name) => {
        const before = base.nodeAt(name)

        return before === undefined || before.kind === "directory" ? [] : [before.ino]
      })

      if (!Arr.isArrayNonEmpty(inodes)) continue
      const first = inodes[0]

      for (const ino of inodes) union(first, ino)

      for (const name of cls.names) {
        const known = byName.get(name)

        if (known === undefined) byName.set(name, first)
        else union(known, first)
      }
    }
  }

  return find
}

interface Classified {
  readonly decisions: Map<string, Decision>
  readonly scopes: Array<Scope>
}

const classify = (base: Base, ours: Input, theirs: Input): Classified => {
  const inputs = { ours, theirs }
  const union = Arr.sort(new Set([...ours.paths.keys(), ...theirs.paths.keys()]), Order.String)
  const decisions = new Map<string, Decision>()
  const scopes: Array<Scope> = []

  const open = (affected: Iterable<string>, records: ReadonlyArray<ConflictRecord>) => {
    scopes.push({
      paths: new Set(affected),
      records: [...records],
      recorded: new Set(records.map((record) => record.pathKey))
    })
  }

  // Which base node a side's class is: the node whose name still carries its bytes, else the only node whose kept
  // names it holds. A class holding kept names of several nodes and none of their bytes is contested.
  const CONTESTED = Symbol("contested")

  const ownersFor = (input: Input) => {
    const owners = new Map<Ino, Ino | typeof CONTESTED | undefined>()
    const kepts = new Map<Ino, ReadonlySet<Ino>>()

    for (const cls of input.classes) {
      const keptOf = new Set<Ino>()
      const inheriting = new Set<Ino>()

      for (const name of cls.names) {
        const before = base.nodeAt(name)
        const change = input.changes.get(name)

        if (before === undefined || before.kind === "directory" || change === undefined || hasKindChange(change)) {
          continue
        }

        keptOf.add(before.ino)

        if (sameBytes(payloadOf(before), cls.node.payload)) inheriting.add(before.ino)
      }

      owners.set(
        cls.ino,
        inheriting.size === 1
          ? [...inheriting][0]
          : keptOf.size === 1
          ? [...keptOf][0]
          : keptOf.size === 0
          ? undefined
          : CONTESTED
      )
      kepts.set(cls.ino, keptOf)
    }

    // A contested class whose other candidate nodes are already owned by sibling classes belongs to the one left.
    const owned = new Set<Ino | typeof CONTESTED | undefined>(owners.values())
    owned.delete(CONTESTED)
    owned.delete(undefined)

    for (const [ino, kept] of kepts) {
      if (owners.get(ino) !== CONTESTED) continue
      const free = [...kept].filter((candidate) => !owned.has(candidate))

      if (free.length === 1) owners.set(ino, free[0])
    }

    return owners
  }

  const ownerOf = { ours: ownersFor(ours), theirs: ownersFor(theirs) }

  const view = (input: Input, original: Class): View => {
    const { ino, names } = original
    const untouched = names.filter((name) => !input.changes.has(name))

    if (untouched.length === names.length) return View.Untouched()

    const kept = names.filter((name) => {
      const change = input.changes.get(name)

      return change !== undefined && !Delta.Change.guards.Removed(change) && !hasKindChange(change)
    })

    // A side that touched this node lists every name of it, so names it left alone still hold the base node.
    if (Arr.isArrayNonEmpty(untouched)) {
      if (kept.length > 0) return View.Ambiguous()
      const node = lookupNode(input.state, base.pathOf(untouched[0]))

      if (node === undefined) throw new Error("Missing unchanged node in a verified merge input")

      return View.Kept({ class: { ino: node.ino, names: untouched, node: resolve(node) } })
    }

    if (kept.length === 0) return View.Removed()
    const candidates = new Map<Ino, Class>()
    let contested = false

    for (const name of kept) {
      const cls = input.classAt.get(name)

      if (cls === undefined) throw new Error("Missing class for a retained merge name")
      const owner = ownerOf[input.side].get(cls.ino)

      if (owner === CONTESTED) contested = true
      else if (owner === ino) candidates.set(cls.ino, cls)
    }

    if (contested) return View.Ambiguous()

    if (candidates.size > 1) {
      // Several classes carry this node's names; the one still holding its bytes is the node, the rest are replacements.
      const inheriting = [...candidates.values()].filter((cls) => sameBytes(original.node.payload, cls.node.payload))

      return Predicate.isTupleOf(inheriting, 1) ? View.Kept({ class: inheriting[0] }) : View.Ambiguous()
    }

    const [candidate] = candidates.values()

    return candidate === undefined ? View.Removed() : View.Kept({ class: candidate })
  }

  // Two sides that left a node in exactly the same classes agree, however those classes relate to the node.
  const identicalClasses = (names: ReadonlyArray<string>) =>
    names.every((name) => {
      const o = ours.classAt.get(name)
      const t = theirs.classAt.get(name)

      if (o === undefined || t === undefined) return o === t && ours.changes.has(name) === theirs.changes.has(name)

      return sameNames(o.names, t.names) && sameNode(o.node, t.node)
    })

  const find = components(base, [ours, theirs])
  const componentPaths = new Map<Ino, Set<string>>()
  const componentOf = new Map<string, ReadonlySet<string>>()

  const componentFor = (ino: Ino) => {
    const root = find(ino)
    const existing = componentPaths.get(root)

    if (existing !== undefined) return existing
    const paths = new Set<string>()
    componentPaths.set(root, paths)

    return paths
  }

  const classesAt = new Map<Ino, Array<Class>>()

  for (const input of [ours, theirs]) {
    for (const cls of input.classes) {
      const seen = new Set<Ino>()

      for (const name of cls.names) {
        const before = base.nodeAt(name)

        if (before === undefined || before.kind === "directory" || seen.has(before.ino)) continue
        seen.add(before.ino)
        const list = classesAt.get(before.ino) ?? []
        list.push(cls)
        classesAt.set(before.ino, list)
      }
    }
  }

  for (const { ino, names } of base.touched.values()) {
    const component = componentFor(ino)

    const place = (name: string) => {
      component.add(name)
      componentOf.set(name, component)
    }

    for (const name of names) place(name)

    for (const cls of classesAt.get(ino) ?? []) for (const name of cls.names) place(name)
  }

  const eliminatedAbove = (side: Side, pathKey: string) =>
    inputs[side].eliminated.find((root) => root !== pathKey && isBeneath(pathKey, root))

  // How a side that no longer holds a name gave it up: with the directory above it, by changing its kind, or alone.
  const removalRecord = (removing: Side, pathKey: string, fallback: MergeConflictReason): ConflictRecord => {
    const change = inputs[removing].changes.get(pathKey)

    if (change !== undefined && hasKindChange(change)) return { pathKey, reason: "KindDiverged" }
    const root = eliminatedAbove(removing, pathKey)

    if (root !== undefined && (change === undefined || Delta.Change.guards.Removed(change))) {
      return { pathKey, reason: "ParentRemoved", sides: { [removing]: inputs[removing].changes.get(root) } }
    }

    return { pathKey, reason: fallback }
  }

  // Which classes the inode decisions claimed; the rest are fresh nodes a side wrote.
  const claimed = { ours: new Set<Ino>(), theirs: new Set<Ino>() }

  const inodeRecords = (names: ReadonlyArray<string>, reason: MergeConflictReason): ReadonlyArray<ConflictRecord> =>
    names.map((pathKey) => ({ pathKey, reason }))

  // Base names a node no longer holds; they are removed unless another node or a fresh node takes the name.
  const vacated = new Set<string>()

  for (const original of base.touched.values()) {
    const { ino, names, node: before } = original
    const vO = view(ours, original)
    const vT = view(theirs, original)

    if (View.$is("Kept")(vO)) claimed.ours.add(vO.class.ino)

    if (View.$is("Kept")(vT)) claimed.theirs.add(vT.class.ino)

    if (View.$is("Untouched")(vO) && View.$is("Untouched")(vT)) continue
    const component = componentFor(ino)
    const lineage = `m:${ino}`

    // A name two nodes both end up holding was re-pointed differently by the two sides.
    const settle = (finalNames: ReadonlyArray<string>, node: Resolved) => {
      const contested = finalNames.filter((name) => {
        const existing = decisions.get(name)

        return existing !== undefined && Decision.$is("Node")(existing) && existing.lineage !== lineage
      })

      if (contested.length > 0) {
        open(
          component,
          contested.map((name): ConflictRecord => {
            const reason: MergeConflictReason = base.nodeAt(name) === undefined ? "BothAddedDifferent" : "BothChanged"

            return { pathKey: name, reason }
          })
        )

        return
      }

      for (const name of finalNames) decisions.set(name, Decision.Node({ lineage, node }))

      for (const name of names) if (!finalNames.includes(name)) vacated.add(name)
    }

    if (View.$is("Ambiguous")(vO) || View.$is("Ambiguous")(vT)) {
      const unopposed = View.$is("Untouched")(vO) || View.$is("Untouched")(vT) || identicalClasses(names)

      if (!unopposed) {
        open(component, inodeRecords(Arr.sort(component, Order.String), "HardLinkGroupDiverged"))
        continue
      }

      // A side split the node in ways no class can claim and nothing opposes it: its classes stand as fresh nodes.
      for (const name of names) vacated.add(name)
      continue
    }

    const sideOf = (v: View) => View.$is("Kept")(v) ? v.class : undefined
    const cO = sideOf(vO)
    const cT = sideOf(vT)

    if (cO === undefined || cT === undefined) {
      const kept = cO ?? cT

      if (kept === undefined) {
        settle([], before)
        continue
      }

      const removing: Side = cO === undefined ? "ours" : "theirs"
      const removedView = removing === "ours" ? vO : vT

      if (View.$is("Untouched")(removedView)) {
        settle(kept.names, kept.node)
        continue
      }

      const added = kept.names.filter((name) => !names.includes(name))
      const nodeChanged = !sameNode(before, kept.node)

      if (added.length > 0) {
        open(component, inodeRecords(added, "ChangedRemoved"))
        continue
      }

      if (nodeChanged) {
        open(component, kept.names.map((name) => removalRecord(removing, name, "ChangedRemoved")))
        continue
      }

      // The other side only unlinked some names; removing them all agrees with that.
      settle([], before)
      continue
    }

    const mergedNames = mergeNames(names, cO.names, cT.names)

    if (Result.isFailure(mergedNames)) {
      open(component, inodeRecords(Arr.sort(component, Order.String), mergedNames.failure))
      continue
    }

    const finalNames = mergedNames.success

    const { clashes, node } = combine(before, cO.node, cT.node)

    if (clashes.length > 0) {
      open(component, inodeRecords(finalNames, "BothChanged"))
      continue
    }

    settle(finalNames, node)
  }

  // Fresh nodes: classes no inode decision claimed, decided name by name against the other side.
  const fresh = (input: Input) => {
    const byName = new Map<string, Class>()

    for (const cls of input.classes) {
      if (claimed[input.side].has(cls.ino)) continue

      for (const name of cls.names) byName.set(name, cls)
    }

    return byName
  }

  const freshClassAt = { ours: fresh(ours), theirs: fresh(theirs) }

  const isDirectoryPath = (pathKey: string) =>
    base.nodeAt(pathKey)?.kind === "directory" ||
    SIDES.some((side) => {
      const change = inputs[side].changes.get(pathKey)

      return change !== undefined && !Delta.Change.guards.Removed(change) && Delta.kindOf(change) === "directory"
    })

  const freshNames = new Set([...freshClassAt.ours.keys(), ...freshClassAt.theirs.keys()])
  const freshDecided = new Set<string>()

  // Names both sides wrote afresh first, so a shared node gathers every name either side gave it.
  for (const name of freshNames) {
    const cO = freshClassAt.ours.get(name)
    const cT = freshClassAt.theirs.get(name)

    if (cO === undefined || cT === undefined || freshDecided.has(name) || isDirectoryPath(name)) continue
    const shared = new Set([...cO.names, ...cT.names])

    for (const member of shared) freshDecided.add(member)
    const combined = combineFresh(cO.node, cT.node)

    if (combined === undefined) {
      const reason: MergeConflictReason = base.nodeAt(name) === undefined ? "BothAddedDifferent" : "KindDiverged"
      open(shared, [{ pathKey: name, reason }])
      continue
    }

    const lineage = `m:${[...shared].reduce(Order.min(Order.String), name)}`

    for (const member of shared) decisions.set(member, Decision.Node({ lineage, node: combined }))
  }

  for (const side of SIDES) {
    for (const [name, cls] of freshClassAt[side]) {
      if (freshDecided.has(name) || isDirectoryPath(name)) continue
      freshDecided.add(name)
      const existing = decisions.get(name)

      // A fresh node at a name the other side's node still holds: two different nodes for one name.
      if (existing !== undefined && Decision.$is("Node")(existing)) {
        const affected = new Set([...cls.names, ...(componentOf.get(name) ?? [])])
        const before = base.nodeAt(name)

        const reason: MergeConflictReason = before === undefined
          ? "BothAddedDifferent"
          : before.kind !== cls.node.kind
          ? "KindDiverged"
          : "BothChanged"

        open(affected, [{ pathKey: name, reason }])
        continue
      }

      decisions.set(name, Decision.Node({ lineage: `${side}:${cls.ino}`, node: cls.node }))
    }
  }

  for (const name of vacated) if (!decisions.has(name)) decisions.set(name, Decision.Removed())

  // Directories, top down. A change beneath a removed directory disputes the removal unless it is a removal too, a
  // timestamp-only touch, or a name the node decisions already gave up.
  const survivesBeneath = (side: Side, root: string) =>
    beneath(inputs[side].sorted, root).filter((candidate) => {
      const change = inputs[side].changes.get(candidate)
      const decision = decisions.get(candidate)

      return change !== undefined && !Delta.Change.guards.Removed(change) && !isTimestampsOnly(change) &&
        !(decision !== undefined && Decision.$is("Removed")(decision))
    })

  // A node decision from the node pass stands; a vacated name is free for what the directory pass finds there.
  const holdsNode = (pathKey: string) => {
    const existing = decisions.get(pathKey)

    return existing !== undefined && Decision.$is("Node")(existing)
  }

  const sideLineage = (side: Side, pathKey: string) => {
    const ino = inputs[side].classAt.get(pathKey)?.ino

    return ino === undefined ? `${side}:dir:${pathKey}` : `${side}:${ino}`
  }

  const eliminate = (side: Side, pathKey: string, change: Change) => {
    const disputed = survivesBeneath(other(side), pathKey)

    if (disputed.length > 0) {
      const affected = [pathKey, ...beneath(union, pathKey)]
      open(
        affected,
        disputed.map((candidate) => ({
          pathKey: candidate,
          reason: "ParentRemoved" as const,
          sides: { [side]: change }
        }))
      )

      return
    }

    if (holdsNode(pathKey)) return
    const after = lookupNode(inputs[side].state, base.pathOf(pathKey))
    decisions.set(
      pathKey,
      after === undefined
        ? Decision.Removed()
        : Decision.Node({ lineage: sideLineage(side, pathKey), node: resolve(after) })
    )
  }

  const directoryNode = (side: Side, pathKey: string) => {
    const node = lookupNode(inputs[side].state, base.pathOf(pathKey))

    if (node === undefined) throw new Error("Missing node for a verified directory change")

    return resolve(node)
  }

  for (const pathKey of union) {
    if (!isDirectoryPath(pathKey)) continue
    const o = ours.changes.get(pathKey)
    const t = theirs.changes.get(pathKey)
    const before = base.nodeAt(pathKey)

    const oneSide = (side: Side, change: Change) => {
      if (before?.kind === "directory" && (Delta.Change.guards.Removed(change) || hasKindChange(change))) {
        eliminate(side, pathKey, change)

        return
      }

      if (holdsNode(pathKey)) return
      const node = directoryNode(side, pathKey)
      decisions.set(pathKey, Decision.Node({ lineage: sideLineage(side, pathKey), node }))
    }

    if (o === undefined || t === undefined) {
      if (o !== undefined) oneSide("ours", o)
      else if (t !== undefined) oneSide("theirs", t)
      continue
    }

    const oReal = !isTimestampsOnly(o)
    const tReal = !isTimestampsOnly(t)

    if (Delta.Change.guards.Removed(o) && Delta.Change.guards.Removed(t)) {
      decisions.set(pathKey, Decision.Removed())
      continue
    }

    if (!oReal || !tReal) {
      const real = oReal ? o : t
      const side: Side = oReal ? "ours" : "theirs"

      if (Delta.Change.guards.Removed(real) || hasKindChange(real)) {
        oneSide(side, real)
        continue
      }
    }

    if (Delta.Change.guards.Removed(o) || Delta.Change.guards.Removed(t)) {
      const removing: Side = Delta.Change.guards.Removed(o) ? "ours" : "theirs"
      const change = removing === "ours" ? t : o
      const fallback: MergeConflictReason = hasKindChange(change) ? "KindDiverged" : "ChangedRemoved"
      open([pathKey, ...beneath(union, pathKey)], [removalRecord(removing, pathKey, fallback)])
      continue
    }

    const nO = directoryNode("ours", pathKey)
    const nT = directoryNode("theirs", pathKey)

    if (before === undefined || hasKindChange(o) || hasKindChange(t)) {
      // Both sides wrote a directory here, or at least one replaced what was here.
      const bothWrote = before === undefined || (hasKindChange(o) && hasKindChange(t))
      const combined = bothWrote ? combineFresh(nO, nT) : undefined

      if (combined === undefined) {
        const reason: MergeConflictReason = before === undefined ? "BothAddedDifferent" : "KindDiverged"
        open([pathKey, ...beneath(union, pathKey)], [{ pathKey, reason }])
        continue
      }

      if (!holdsNode(pathKey)) {
        decisions.set(pathKey, Decision.Node({ lineage: `m:dir:${pathKey}`, node: combined }))
      }

      continue
    }

    const { clashes, node } = combine(resolve(before), nO, nT)

    if (clashes.length > 0) {
      open([pathKey], [{ pathKey, reason: "BothChanged" }])
      continue
    }

    if (!holdsNode(pathKey)) decisions.set(pathKey, Decision.Node({ lineage: `m:dir:${pathKey}`, node }))
  }

  // A conflict keeps its paths at base, and base must stay consistent: every name of a node tied to a conflicted
  // path stays too, and so does the subtree of any directory a side removed above one.
  const eliminatedAround = (pathKey: string) =>
    SIDES.flatMap((side) => inputs[side].eliminated.filter((root) => root === pathKey || isBeneath(pathKey, root)))

  const subtreeOf = new Map<string, ReadonlyArray<string>>()

  const subtree = (dir: string) => {
    const known = subtreeOf.get(dir)

    if (known !== undefined) return known
    const members = [dir, ...beneath(union, dir)]
    subtreeOf.set(dir, members)

    return members
  }

  // Names that joined a scope only because they share a node with a conflicted name.
  const pulledByNode = new Set<string>()
  let grew = true

  // Scopes first grow by node and by the directories removed above their paths and merge, so each removed directory's
  // subtree is added once per merged scope; a subtree that brings new nodes in starts the round again.
  while (true) {
    if (!grew) {
      for (const scope of scopes) {
        for (const dir of Array.from(scope.paths)) {
          if (!eliminatedAround(dir).includes(dir)) continue

          for (const candidate of subtree(dir)) {
            if (!scope.paths.has(candidate)) {
              scope.paths.add(candidate)
              grew = true
            }
          }
        }
      }

      if (!grew) break
    }

    grew = false

    for (const scope of scopes) {
      const current = Array.from(scope.paths)
      const absorbed = new Set<string>()

      for (const pathKey of current) {
        const shared = componentOf.get(pathKey) ?? []
        const beneathDirs: Array<string> = []

        for (const dir of eliminatedAround(pathKey)) {
          if (absorbed.has(dir)) continue
          absorbed.add(dir)
          beneathDirs.push(dir)
        }

        for (const candidate of shared) {
          if (!scope.paths.has(candidate)) {
            scope.paths.add(candidate)
            pulledByNode.add(candidate)
            grew = true
          }
        }

        for (const candidate of beneathDirs) {
          if (!scope.paths.has(candidate)) {
            scope.paths.add(candidate)
            grew = true
          }
        }
      }
    }

    // Overlapping scopes resolve as one.
    const owner = new Map<string, Scope>()
    const merged: Array<Scope> = []
    const dead = new Set<Scope>()

    const absorb = (target: Scope, source: Scope) => {
      for (const pathKey of source.paths) {
        target.paths.add(pathKey)
        owner.set(pathKey, target)
      }

      for (const record of source.records) {
        if (target.recorded.has(record.pathKey)) continue
        target.recorded.add(record.pathKey)
        target.records.push(record)
      }
    }

    for (const scope of scopes) {
      let target: Scope | undefined

      for (const pathKey of scope.paths) {
        const existing = owner.get(pathKey)

        if (existing === undefined || existing === target) continue

        if (target === undefined) target = existing
        else {
          absorb(target, existing)
          dead.add(existing)
        }
      }

      if (target === undefined) {
        merged.push(scope)

        for (const pathKey of scope.paths) owner.set(pathKey, scope)
        continue
      }

      absorb(target, scope)
      grew = true
    }

    scopes.splice(0, scopes.length, ...merged.filter((scope) => !dead.has(scope)))
  }

  // A changed name that stays at base only because it shares a node with a conflicted name is reported too,
  // otherwise its change would vanish without a record. Paths beneath a conflicted directory are not: the
  // directory's record covers them.
  for (const scope of scopes) {
    const known = new Set(scope.records.map((record) => record.pathKey))

    for (const pathKey of scope.paths) {
      const decision = decisions.get(pathKey)

      if (known.has(pathKey) || !pulledByNode.has(pathKey) || decision === undefined) continue

      if (Decision.$is("Node")(decision) && SIDES.some((side) => inputs[side].changes.has(pathKey))) {
        scope.records.push({ pathKey, reason: "HardLinkGroupDiverged" })
      }
    }
  }

  for (const scope of scopes) for (const pathKey of scope.paths) decisions.delete(pathKey)

  return { decisions, scopes }
}

interface Settled {
  readonly decisions: ReadonlyMap<string, Decision>
  readonly conflicts: ReadonlyArray<MergeConflict>
}

// Apply resolutions: a scope taken from one side holds exactly what that side left at each of its paths.
const settle = Effect.fnUntraced(function*(
  base: Base,
  classified: Classified,
  inputs: { readonly ours: Input; readonly theirs: Input },
  resolutions: ReadonlyArray<MergeResolution>,
  review?: (
    paths: ReadonlySet<string>,
    details: ReadonlyArray<MergeConflict>
  ) => Take | undefined
) {
  const takes = new Map<string, Take>()

  for (const resolution of resolutions) {
    const bytes = getBytes(resolution.path)

    if (bytes === undefined) return yield* argumentFailure(OPERATION, "resolutions")
    const pathKey = Delta.key(bytes)

    if (takes.has(pathKey) && takes.get(pathKey) !== resolution.take) {
      return yield* argumentFailure(OPERATION, "resolutions")
    }

    takes.set(pathKey, resolution.take)
  }

  const reported = new Set(classified.scopes.flatMap((scope) => scope.records.map((record) => record.pathKey)))

  for (const pathKey of takes.keys()) {
    if (!reported.has(pathKey)) return yield* argumentFailure(OPERATION, "resolutions")
  }

  const decisions = new Map(classified.decisions)
  const conflicts: Array<MergeConflict> = []

  for (const scope of classified.scopes) {
    // A scope takes one side as a whole: every reported path resolved the same way, or none of them.
    const chosen = new Set(scope.records.map((record) => takes.get(record.pathKey)))

    if (chosen.size > 1) return yield* argumentFailure(OPERATION, "resolutions")
    const [pathTake] = chosen

    const details = pathTake === undefined ?
      scope.records.map((record) => ({
        path: makeBytePath(base.pathOf(record.pathKey)),
        reason: record.reason,
        ours: sideChange(record.sides?.ours ?? inputs.ours.changes.get(record.pathKey)),
        theirs: sideChange(record.sides?.theirs ?? inputs.theirs.changes.get(record.pathKey))
      })) :
      []

    const take = review === undefined ? pathTake : review(scope.paths, details)

    if (take === undefined) {
      for (const detail of details) conflicts.push(detail)

      continue
    }

    if (take === "base") continue
    const input = inputs[take]

    for (const pathKey of scope.paths) {
      const change = input.changes.get(pathKey)

      if (change === undefined) continue

      if (Delta.Change.guards.Removed(change)) {
        decisions.set(pathKey, Decision.Removed())
        continue
      }

      const cls = input.classAt.get(pathKey)

      if (cls !== undefined) {
        decisions.set(pathKey, Decision.Node({ lineage: `${take}:${cls.ino}`, node: cls.node }))
        continue
      }

      const node = lookupNode(input.state, base.pathOf(pathKey))

      if (node === undefined) return yield* imageFailure(OPERATION, "InvalidStructure", { field: "changes" })
      decisions.set(pathKey, Decision.Node({ lineage: `${take}:dir:${pathKey}`, node: resolve(node) }))
    }
  }

  return {
    decisions,
    conflicts: Arr.sortWith(conflicts, (conflict) => conflict.path, bytePathOrder)
  } satisfies Settled
})

const differencesBetween = (before: Node, after: Resolved, hardLinks: boolean): ReadonlyArray<SnapshotDifference> =>
  Delta.differenceOrder.filter((field) => {
    if (field === "kind") return before.kind !== after.kind

    if (field === "content" || field === "target") {
      return before.kind === after.kind && after.kind !== "directory" &&
        Delta.payloadDifference(after.kind) === field &&
        !sameBytes(payloadOf(before), after.payload)
    }

    if (field === "hardLinks") return hardLinks

    return before.metadata[field] !== after.metadata[field]
  })

// Lay the decisions out as one change list: removals as they are, and every lineage with its first name in byte order
// carrying the node and the other names linking to it.
const emit = (base: Base, decisions: ReadonlyMap<string, Decision>) => {
  const changes: Array<{ readonly path: Uint8Array; readonly change: Change }> = []
  const encode = CanonicalBase64.encode
  const lineages = new Map<string, { readonly names: Arr.NonEmptyArray<string>; readonly node: Resolved }>()
  const { pathOf } = base

  for (const [pathKey, decision] of decisions) {
    if (Decision.$is("Removed")(decision)) {
      const before = base.nodeAt(pathKey)

      if (before === undefined) return Result.fail("a removed path was missing from the base")
      const path = pathOf(pathKey)
      changes.push({
        path,
        change: Delta.Change.cases.Removed.make({ path: encode(path), kind: before.kind }, UNCHECKED)
      })
      continue
    }

    const group = lineages.get(decision.lineage)

    if (group === undefined) lineages.set(decision.lineage, { names: [pathKey], node: decision.node })
    else group.names.push(pathKey)
  }

  for (const { names, node } of lineages.values()) {
    const sorted = Arr.sort(names, Order.String)
    const headKey = sorted[0]
    const groupKey = sorted.length > 1 ? sorted.join("/") : undefined
    const headPath = encode(pathOf(headKey))

    const deltaNode = (pathKey: string, withPayload: boolean): Delta.DeltaNode => {
      if (pathKey !== headKey) return Delta.DeltaNode.cases.link.make({ to: headPath }, UNCHECKED)

      if (node.kind === "directory") return Delta.DeltaNode.cases.directory.make({ metadata: node.metadata }, UNCHECKED)

      if (node.payload === undefined) throw new Error("Missing payload on a merged file or symlink")

      if (node.kind === "file") {
        return Delta.DeltaNode.cases.file.make(
          withPayload
            ? {
              metadata: node.metadata,
              content: Delta.InlineContent.make({ bytes: encode(node.payload) }, UNCHECKED)
            }
            : { metadata: node.metadata },
          UNCHECKED
        )
      }

      return Delta.DeltaNode.cases.symlink.make(
        withPayload ? { metadata: node.metadata, target: encode(node.payload) } : { metadata: node.metadata },
        UNCHECKED
      )
    }

    const emitted: Array<{ readonly path: Uint8Array; readonly change: Change }> = []
    let headEmitted = false

    for (const pathKey of sorted) {
      const path = pathOf(pathKey)
      const before = base.nodeAt(pathKey)
      const baseGroup = base.side.groupOf.get(pathKey) ?? pathKey
      const hardLinks = (groupKey ?? pathKey) !== baseGroup

      if (before === undefined) {
        headEmitted ||= pathKey === headKey
        emitted.push({
          path,
          change: Delta.Change.cases.Added.make(
            { path: encode(path), kind: node.kind, node: deltaNode(pathKey, true) },
            UNCHECKED
          )
        })
        continue
      }

      const differences = differencesBetween(before, node, hardLinks)

      if (differences.length === 0) continue
      const withPayload = differences.includes("kind") || differences.includes(Delta.payloadDifference(node.kind))
      headEmitted ||= pathKey === headKey

      emitted.push({
        path,
        change: Delta.Change.cases.Updated.make({
          path: encode(path),
          beforeKind: before.kind,
          afterKind: node.kind,
          differences,
          node: deltaNode(pathKey, withPayload)
        }, UNCHECKED)
      })
    }

    // Every name of a lineage shares its node and group, so a member with differences implies the head has them too.
    if (emitted.length > 0 && !headEmitted) return Result.fail("a hard-link group was emitted without its head")

    changes.push(...emitted)
  }

  return Result.succeed(Arr.sortWith(changes, (entry) => entry.path, bytesOrder).map(({ change }) => change))
}

/** @internal */
export const mergeSnapshotDeltas = Effect.fnUntraced(function*(
  base: Snapshot,
  ours: SnapshotDelta,
  theirs: SnapshotDelta,
  resolutions: ReadonlyArray<MergeResolution>,
  limits: DeltaBudget
) {
  const documents = { ours: yield* Delta.getDocument(ours), theirs: yield* Delta.getDocument(theirs) }

  const value = yield* Image.valueOf(base)
  const identity = yield* Merkle.identify(value, Delta.baseBudget(limits))

  const states = {
    ours: yield* Delta.verifyWith(value, identity, documents.ours, limits),
    theirs: yield* Delta.verifyWith(value, identity, documents.theirs, limits)
  }

  const inputs = {
    ours: indexSide("ours", documents.ours, states.ours, value),
    theirs: indexSide("theirs", documents.theirs, states.theirs, value)
  }

  const indexed = indexBase(value, identity, [inputs.ours, inputs.theirs])
  const classified = classify(indexed, inputs.ours, inputs.theirs)
  const settled = yield* settle(indexed, classified, inputs, resolutions)

  const delta = yield* emitDelta(indexed, settled.decisions, limits)

  return { delta, conflicts: settled.conflicts }
})

const emitDelta = Effect.fnUntraced(function*(
  indexed: Base,
  decisions: ReadonlyMap<string, Decision>,
  limits: DeltaBudget
) {
  const { value, identity } = indexed

  const changes = yield* Result.match(emit(indexed, decisions), {
    onFailure: (reason) => Effect.die(new Error(`mergeSnapshotDeltas: ${reason}`)),
    onSuccess: Effect.succeed
  })

  if (changes.length > limits.records) {
    return yield* imageFailure(OPERATION, "LimitExceeded", { field: "deltaRecords" })
  }

  const draft: Delta.Document = {
    format: Delta.FORMAT,
    version: 1,
    base: CanonicalBase64.encode(identity.digest),
    target: CanonicalBase64.encode(identity.digest),
    changes
  }

  const folded = yield* Effect.fromResult(Delta.fold(value, identity, draft))
  yield* Effect.fromResult(Delta.outputIssue(limits, folded))
  const target = yield* Delta.foldedIdentity(value, folded, identity, limits)
  const document: Delta.Document = { ...draft, target: CanonicalBase64.encode(target) }
  yield* Effect.fromResult(Delta.validate(document, limits))

  return SnapshotDeltaModel.make(document)
})

interface OverlayMergeOptions {
  readonly paths?: ReadonlyArray<MergeResolution>
  readonly review?: {
    readonly prefix: string
    readonly resolutions: ReadonlyArray<{ readonly key: string; readonly take: Take }>
  }
  readonly renames?: ReadonlyArray<{ readonly source: MergeResolution["path"]; readonly take: Take }>
}

interface RenameConflict {
  readonly source: MergeResolution["path"]
  readonly path: MergeResolution["path"]
  readonly reason: "RenameDiverged" | "BothChanged" | "ChangedRemoved" | "BothAddedDifferent"
  readonly ours: {
    readonly destination: MergeResolution["path"] | undefined
    readonly changes: MergeSideChange
    readonly independentAddition: boolean
  }
  readonly theirs: {
    readonly destination: MergeResolution["path"] | undefined
    readonly changes: MergeSideChange
    readonly independentAddition: boolean
  }
}

const summarizeRenameSide = (before: Node, local: LocalNodes, path: Uint8Array | undefined) => {
  const meaningful = local.node === undefined
    ? []
    : differencesBetween(before, resolve(local.node), false).filter((field) => !isTimeField(field))

  return {
    destination: path === undefined ? undefined : makeBytePath(path.slice()),
    changes: local.node === undefined
      ? Removed.make({ kind: before.kind }, UNCHECKED)
      : meaningful.length === 0
      ? Unchanged.make({}, UNCHECKED)
      : Updated.make({ beforeKind: before.kind, afterKind: local.node.kind, differences: meaningful }, UNCHECKED),
    independentAddition: local.addition !== undefined
  }
}

const chooseRename = (
  before: Resolved,
  group: RenameGroup,
  ours: LocalNodes,
  theirs: LocalNodes
): { readonly node?: Resolved } | { readonly reason: RenameConflict["reason"] } => {
  if (group.ours !== undefined && group.theirs !== undefined && !sameBytes(group.ours, group.theirs)) {
    return { reason: "RenameDiverged" }
  }

  if (ours.node === undefined || theirs.node === undefined) {
    const moved = ours.node ?? theirs.node

    return moved === undefined || sameNode(before, resolve(moved)) ? {} : { reason: "ChangedRemoved" }
  }

  const combined = combine(before, resolve(ours.node), resolve(theirs.node))

  if (combined.clashes.length > 0) return { reason: "BothChanged" }

  const addition = ours.addition ?? theirs.addition
  const node = addition === undefined ? combined.node : combineFresh(combined.node, resolve(addition.node))

  return node === undefined ? { reason: "BothAddedDifferent" } : { node }
}

type OverlayConflictGroup =
  | {
    readonly kind: "path"
    readonly key: string
    readonly affectedPaths: ReadonlyArray<ReturnType<typeof makeBytePath>>
    readonly details: ReadonlyArray<MergeConflict>
  }
  | {
    readonly kind: "rename"
    readonly key: string
    readonly affectedPaths: ReadonlyArray<ReturnType<typeof makeBytePath>>
    readonly detail: RenameConflict
  }

/** @internal */
export const mergeOverlayCaptures = Effect.fnUntraced(function*(
  base: Snapshot,
  ours: MergeCapture,
  theirs: MergeCapture,
  limits: DeltaBudget,
  options: OverlayMergeOptions = {}
) {
  const resolutions = options.renames ?? []
  const pathResolutions = options.paths ?? []

  if (resolutions.length + pathResolutions.length + (options.review?.resolutions.length ?? 0) > limits.records) {
    return yield* imageFailure(OVERLAY_OPERATION, "LimitExceeded", { field: "mergeResolutions" })
  }

  const choices = new Map<string, Take>()
  const conflictGroups: Array<OverlayConflictGroup> = []
  let groupIndex = 0

  for (const { key, take } of options.review?.resolutions ?? []) {
    if (choices.has(key)) return yield* argumentFailure(OVERLAY_OPERATION, "resolutions")
    choices.set(key, take)
  }

  const review = (makeGroup: (key: string) => OverlayConflictGroup) => {
    const key = `${options.review?.prefix}:${groupIndex++}`
    const take = choices.get(key)

    if (take === undefined) conflictGroups.push(makeGroup(key))
    else choices.delete(key)

    return take
  }

  const value = yield* Image.valueOf(base)
  const identity = yield* Merkle.identify(value, Delta.baseBudget(limits))

  const captures = {
    ours: yield* prepareCapture(ours, base, identity, limits),
    theirs: yield* prepareCapture(theirs, base, identity, limits)
  }

  const groups = yield* collectGroups(captures.ours, captures.theirs, limits)

  const pending = new Map<string, {
    readonly group: RenameGroup
    readonly ours: LocalNodes
    readonly theirs: LocalNodes
    readonly before: Node
    readonly destination: Uint8Array
    readonly reason: RenameConflict["reason"]
  }>()

  const renamePaths = new Map<string, Uint8Array>()
  const renameDecisions = new Map<string, Decision>()
  const renameConflicts: Array<RenameConflict> = []

  const place = (key: string, node: Resolved) =>
    renameDecisions.set(key, Decision.Node({ lineage: `rename:${key}`, node }))

  for (const [key, group] of groups) {
    const ours = yield* Effect.fromResult(localNodes(captures.ours, group, "ours"))
    const theirs = yield* Effect.fromResult(localNodes(captures.theirs, group, "theirs"))
    const before = lookupNode(value, group.source)
    const destination = group.ours ?? group.theirs

    if (before === undefined || destination === undefined) {
      return yield* imageFailure(OVERLAY_OPERATION, "InvalidStructure", { field: "renameLineage" })
    }

    const result = chooseRename(resolve(before), group, ours, theirs)
    const targetKey = Delta.key(destination)

    renamePaths.set(key, group.source)
    renamePaths.set(targetKey, destination)

    if (group.theirs !== undefined) renamePaths.set(Delta.key(group.theirs), group.theirs)

    if ("reason" in result) {
      pending.set(key, { group, ours, theirs, before, destination, reason: result.reason })
      continue
    }

    renameDecisions.set(key, Decision.Removed())

    if (result.node !== undefined) place(targetKey, result.node)
  }

  if (resolutions.length > pending.size) return yield* argumentFailure(OVERLAY_OPERATION, "renames")
  const takes = new Map<string, Take>()

  for (const { source, take } of resolutions) {
    const path = getBytes(source)
    const key = path === undefined ? undefined : Delta.key(path)

    if (
      key === undefined || !pending.has(key) || takes.has(key) ||
      !isMergeTake(take)
    ) {
      return yield* argumentFailure(OVERLAY_OPERATION, "renames")
    }

    takes.set(key, take)
  }

  for (const [key, { group, ours, theirs, before, destination, reason }] of pending) {
    const detail = (): RenameConflict => ({
      source: makeBytePath(group.source.slice()),
      path: makeBytePath((reason === "RenameDiverged" ? group.source : destination).slice()),
      reason,
      ours: summarizeRenameSide(before, ours, group.ours),
      theirs: summarizeRenameSide(before, theirs, group.theirs)
    })

    const take = options.review === undefined ? takes.get(key) : review((key) => {
      const affectedPaths = [group.source, destination]

      if (group.theirs !== undefined && !sameBytes(group.theirs, destination)) affectedPaths.push(group.theirs)

      return {
        kind: "rename",
        key,
        affectedPaths: Arr.sortWith(affectedPaths, (path) => path, bytesOrder).map((path) =>
          makeBytePath(path.slice())
        ),
        detail: detail()
      }
    })

    if (take === undefined) {
      if (options.review === undefined) renameConflicts.push(detail())
      continue
    }

    if (take === "base") continue
    const local = take === "ours" ? ours : theirs
    const moved = group[take]

    if (local.atSource === undefined) renameDecisions.set(key, Decision.Removed())
    else place(key, resolve(local.atSource))

    if (moved !== undefined && local.node !== undefined) place(Delta.key(moved), resolve(local.node))

    if (local.addition !== undefined) place(Delta.key(local.addition.path), resolve(local.addition.node))
  }

  const before = Delta.side(value, identity)

  const inputs = {
    ours: yield* overlayInput("ours", before, captures.ours, renamePaths, limits),
    theirs: yield* overlayInput("theirs", before, captures.theirs, renamePaths, limits)
  }

  const indexed = indexBase(value, identity, [inputs.ours, inputs.theirs], renamePaths)
  const classified = classify(indexed, inputs.ours, inputs.theirs)
  const reportedPaths = classified.scopes.reduce((total, scope) => total + scope.records.length, 0)

  if (pathResolutions.length > reportedPaths) return yield* argumentFailure(OVERLAY_OPERATION, "paths")
  const chosen = new Set<string>()

  for (const { path, take } of pathResolutions) {
    const bytes = getBytes(path)
    const key = bytes === undefined ? undefined : Delta.key(bytes)

    if (
      key === undefined || renamePaths.has(key) || chosen.has(key) ||
      !isMergeTake(take)
    ) {
      return yield* argumentFailure(OVERLAY_OPERATION, "paths")
    }

    chosen.add(key)
  }

  const settled = yield* settle(
    indexed,
    classified,
    inputs,
    pathResolutions,
    options.review === undefined ?
      undefined :
      (paths, details) =>
        review((key) => ({
          kind: "path",
          key,
          affectedPaths: Arr.sort(paths, Order.String).map((path) => makeBytePath(indexed.pathOf(path))),
          details
        }))
  )

  if (choices.size > 0) return yield* argumentFailure(OVERLAY_OPERATION, "resolutions")

  const decisions = new Map([...settled.decisions, ...renameDecisions])
  const delta = yield* emitDelta(indexed, decisions, limits)

  return {
    delta,
    conflicts: settled.conflicts,
    conflictGroups,
    renameConflicts: Arr.sortWith(renameConflicts, (conflict) => conflict.source, bytePathOrder)
  }
})

const overlayInput = Effect.fnUntraced(function*(
  side: Side,
  base: Delta.Side,
  capture: PreparedCapture,
  excluded: ReadonlyMap<string, Uint8Array>,
  limits: DeltaBudget
) {
  const target = Delta.side(capture.state, capture.target)
  const document = yield* Effect.fromResult(Delta.diffIdentified(base, target, limits))
  const changes = document.changes.filter((change) => !excluded.has(Delta.key(CanonicalBase64.toBytes(change.path))))

  return indexSide(side, { ...document, changes }, capture.state, base.value)
})
