import type { FrameCrypto } from '../../Application/Ports/FrameCrypto'
import { deliveryOf } from './deliveryOf'
import { digestOf } from './digestOf'
import { isAckValid } from './isAckValid'
import { revokerOf } from './revokerOf'
import { signAck } from './signAck'
import { signRevoke } from './signRevoke'

function parsedBody(body: Uint8Array): unknown {
  try {
    return JSON.parse(Buffer.from(body).toString('utf8'))
  } catch {
    return null
  }
}

// What is signed and checked on the wire, with the platform's own crypto.
export const frameCrypto: FrameCrypto = {
  bytesOf: (sealed) => Buffer.from(JSON.stringify(sealed)),
  parsedBody,
  digestOf,
  digestOfText: (text) => digestOf(Buffer.from(text)),
  signAck,
  isAckValid,
  deliveryOf,
  signRevoke: (signing) => ({ ...signRevoke(signing) }),
  revokerOf
}
