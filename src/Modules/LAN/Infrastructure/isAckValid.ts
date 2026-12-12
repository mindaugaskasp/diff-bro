import { createPublicKey, verify } from 'node:crypto'
import type { Acked } from './Acked'
import { ackMessage } from './ackMessage'

export function isAckValid(signKey: unknown, acked: Acked, signature: unknown): boolean {
  if (typeof signature !== 'string' || typeof signKey !== 'string' || signKey === '') return false
  try {
    const key = createPublicKey(signKey)
    return verify(null, ackMessage(acked), key, Buffer.from(signature, 'base64'))
  } catch {
    return false
  }
}
