const BITS = 8

export function bigEndianBytes(amount: bigint, count: number): number[] {
  return Array.from({ length: count }, (_unused, index) =>
    Number((amount >> BigInt(BITS * (count - 1 - index))) & 0xffn)
  )
}
