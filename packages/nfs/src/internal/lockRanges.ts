/** @internal */
export const MAX_OFFSET = 0xffff_ffff_ffff_ffffn

/** @internal */
export interface LockRange {
  readonly offset: bigint
  /** Exclusive end; one past uint64's maximum denotes a lock through EOF. */
  readonly end: bigint
}

/** Build a nonempty interval split or merged from validated locks. @internal */
export const lockRangeBetween = (offset: bigint, end: bigint): LockRange => ({ offset, end })

/** @internal */
export const lockRange = (offset: bigint, length: bigint): LockRange | undefined => {
  if (length === 0n || (length !== MAX_OFFSET && offset + length > MAX_OFFSET)) return undefined

  return lockRangeBetween(offset, length === MAX_OFFSET ? MAX_OFFSET + 1n : offset + length)
}

/** Encode the conflicting lock in a LOCK4denied reply. @internal */
export const deniedRange = (held: LockRange, request: LockRange) => {
  if (held.end === MAX_OFFSET + 1n) return { offset: held.offset, length: MAX_OFFSET }

  // [0, MAX_OFFSET) is finite, but its length means through EOF on the wire.
  // Report the conflicting part of that interval without splitting the stored lock.
  if (held.offset === 0n && held.end === MAX_OFFSET) {
    const split = MAX_OFFSET - 1n

    return request.offset < split ? { offset: 0n, length: split } : { offset: split, length: 1n }
  }

  return { offset: held.offset, length: held.end - held.offset }
}

/** @internal */
export const overlaps = (left: LockRange, right: LockRange): boolean =>
  left.offset < right.end && right.offset < left.end

/** @internal */
export const sameRange = (left: LockRange, right: LockRange): boolean =>
  left.offset === right.offset && left.end === right.end
