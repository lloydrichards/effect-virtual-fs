import * as Effect from "effect/Effect"
import * as Order from "effect/Order"

/** @internal */
export const byteAt = (bytes: Uint8Array, index: number): number => {
  const byte = bytes[index]

  if (byte === undefined) throw new RangeError(`Missing byte at offset ${index}`)

  return byte
}

/** @internal */
export const utf8CodePointBytes = (point: number): bigint => {
  if (point < 0x80) return 1n

  if (point < 0x800) return 2n

  return point < 0x10000 ? 3n : 4n
}

const compareBytes = (left: Uint8Array, right: Uint8Array): -1 | 0 | 1 => {
  const length = Math.min(left.length, right.length)

  for (let index = 0; index < length; index++) {
    const l = byteAt(left, index)
    const r = byteAt(right, index)

    if (l !== r) return l < r ? -1 : 1
  }

  if (left.length === right.length) return 0

  return left.length < right.length ? -1 : 1
}

/** @internal */
export const bytesOrder: Order.Order<Uint8Array> = Order.make(compareBytes)

/** @internal */
export const sameBytes = (left: Uint8Array | undefined, right: Uint8Array | undefined): boolean =>
  left === right || (left !== undefined && right !== undefined && compareBytes(left, right) === 0)

// Copy the input to prevent a shared buffer changing during decoding.
/** @internal */
export const decodeUtf8 = <E>(bytes: Uint8Array, onInvalid: (cause: unknown) => E): Effect.Effect<string, E> =>
  Effect.try({ try: () => new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes)), catch: onInvalid })
