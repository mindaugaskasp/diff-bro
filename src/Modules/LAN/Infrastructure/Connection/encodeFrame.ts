import { FRAME_LIMITS } from '../../Domain/Frame/frameLimits'
import { isValidHeader } from '../../Domain/Frame/isValidHeader'

const NO_BODY = new Uint8Array(0)

function uint32(number: number): Buffer {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(number)
  return bytes
}

// Only an item carries a body.
function bodyLimitOf(type: unknown): number {
  return type === 'item' ? FRAME_LIMITS.sealed : 0
}

// A frame is two lengths, each written before what it announces.
export function encodeFrame(header: unknown, body: Uint8Array | null = null): Buffer {
  if (!isValidHeader(header)) throw new Error('bad-frame')
  const json = Buffer.from(JSON.stringify(header))
  const payload = body ?? NO_BODY
  if (json.length > FRAME_LIMITS.header || payload.length > bodyLimitOf(header.type)) {
    throw new Error('frame-too-large')
  }
  return Buffer.concat([uint32(json.length), json, uint32(payload.length), payload])
}
