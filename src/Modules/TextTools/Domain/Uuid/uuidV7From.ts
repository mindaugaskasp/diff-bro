import { bigEndianBytes } from './bigEndianBytes'
import { stampUuid } from './stampUuid'

const TIME_BYTES = 6

// Forty-eight bits of Unix milliseconds lead, so it sorts by time; the rest is random.
export function uuidV7From(random: Uint8Array, now: number): string {
  return stampUuid(
    Uint8Array.from([...bigEndianBytes(BigInt(now), TIME_BYTES), ...random.subarray(TIME_BYTES)]),
    7
  )
}
