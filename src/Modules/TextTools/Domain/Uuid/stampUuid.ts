import { uuidText } from './uuidText'

const VERSION_BYTE = 6
const VARIANT_BYTE = 8

export function stampUuid(bytes: Uint8Array, version: number): string {
  const stamped = Uint8Array.from(bytes)
  const view = new DataView(stamped.buffer)
  view.setUint8(VERSION_BYTE, (view.getUint8(VERSION_BYTE) & 0x0f) | (version << 4))
  view.setUint8(VARIANT_BYTE, (view.getUint8(VARIANT_BYTE) & 0x3f) | 0x80)
  return uuidText(stamped)
}
