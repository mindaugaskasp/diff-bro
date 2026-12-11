// Milliseconds from 1582-10-15 to the Unix epoch.
const GREGORIAN_OFFSET = 12_219_292_800_000n
const TICKS_PER_MILLISECOND = 10_000n
const SIXTY_BITS = 0x0fff_ffff_ffff_ffffn

// Time as UUID versions 1 and 6 count it: 100-nanosecond ticks since the Gregorian reform.
export function gregorianTicks(now: number): bigint {
  return ((BigInt(now) + GREGORIAN_OFFSET) * TICKS_PER_MILLISECOND) & SIXTY_BITS
}
