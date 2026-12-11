import { bigEndianBytes } from './bigEndianBytes'
import { clockAndNode } from './clockAndNode'
import { gregorianTicks } from './gregorianTicks'
import { uuidText } from './uuidText'

const VERSION = 0x6000n

// Version 1 with the timestamp high field first, so it sorts by time.
export function uuidV6From(random: Uint8Array, now: number): string {
  const ticks = gregorianTicks(now)
  return uuidText(
    Uint8Array.from([
      ...bigEndianBytes((ticks >> 12n) & 0xffff_ffff_ffffn, 6),
      ...bigEndianBytes((ticks & 0x0fffn) | VERSION, 2),
      ...clockAndNode(random)
    ])
  )
}
