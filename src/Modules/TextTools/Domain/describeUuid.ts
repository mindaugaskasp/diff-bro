import { uuidBytes } from './uuidBytes'

export interface UuidTraits {
  readonly version: number
  readonly variant: string
}

// By the top three bits of the ninth byte.
const VARIANTS = ['NCS', 'NCS', 'NCS', 'NCS', 'RFC 4122', 'RFC 4122', 'Microsoft', 'reserved']

export function describeUuid(uuid: string): UuidTraits {
  const bytes = uuidBytes(uuid)
  return {
    version: (bytes[6] ?? 0) >> 4,
    variant: VARIANTS[(bytes[8] ?? 0) >> 5] ?? 'reserved'
  }
}
