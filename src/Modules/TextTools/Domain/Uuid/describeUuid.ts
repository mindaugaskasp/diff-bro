import { uuidBytes } from './uuidBytes'

export interface UuidTraits {
  readonly version: number
  readonly variant: string
}

const VERSION_BYTE = 6
const VARIANT_BYTE = 8

// By the top three bits of the ninth byte.
function variantOf(topBits: number): string {
  if (topBits < 4) return 'NCS'
  if (topBits < 6) return 'RFC 4122'
  return topBits === 6 ? 'Microsoft' : 'reserved'
}

export function describeUuid(uuid: string): UuidTraits {
  const bytes = new DataView(uuidBytes(uuid).buffer)
  return {
    version: bytes.getUint8(VERSION_BYTE) >> 4,
    variant: variantOf(bytes.getUint8(VARIANT_BYTE) >> 5)
  }
}
