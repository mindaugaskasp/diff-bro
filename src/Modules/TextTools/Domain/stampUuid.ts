import { uuidText } from './uuidText'

const VERSION_BYTE = 6
const VARIANT_BYTE = 8

export function stampUuid(bytes: Uint8Array, version: number): string {
  const stamped = Uint8Array.from(bytes)
  stamped[VERSION_BYTE] = ((stamped[VERSION_BYTE] ?? 0) & 0x0f) | (version << 4)
  stamped[VARIANT_BYTE] = ((stamped[VARIANT_BYTE] ?? 0) & 0x3f) | 0x80
  return uuidText(stamped)
}
