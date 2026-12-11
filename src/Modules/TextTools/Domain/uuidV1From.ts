import { bigEndianBytes } from './bigEndianBytes'
import { clockAndNode } from './clockAndNode'
import { gregorianTicks } from './gregorianTicks'
import { uuidText } from './uuidText'

const VERSION = 0x1000n

// The timestamp low field first, as version 1 lays it out.
export function uuidV1From(random: Uint8Array, now: number): string {
  const ticks = gregorianTicks(now)
  return uuidText(
    Uint8Array.from([
      ...bigEndianBytes(ticks & 0xffff_ffffn, 4),
      ...bigEndianBytes((ticks >> 32n) & 0xffffn, 2),
      ...bigEndianBytes(((ticks >> 48n) & 0x0fffn) | VERSION, 2),
      ...clockAndNode(random)
    ])
  )
}
