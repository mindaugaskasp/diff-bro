import type { Delivery } from '../../Domain/Delivery/Delivery'
import { isAckValid } from './isAckValid'

function fieldOf(header: unknown, name: string): unknown {
  return typeof header === 'object' && header !== null ? Reflect.get(header, name) : undefined
}

// What an answer to a sent item comes to. Anyone can answer on an address:
// delivery counts only when the recipient signed for exactly what was sent.
export function deliveryOf(
  header: unknown,
  sentTo: { readonly signKey: unknown; readonly digest: string }
): Delivery {
  if (fieldOf(header, 'type') !== 'item-ack') return { isOk: false, reason: 'refused' }
  const isOk = fieldOf(header, 'ok') === true
  const given = fieldOf(header, 'reason')
  const reason = typeof given === 'string' ? given : undefined
  const acked = { kind: 'item', digest: sentTo.digest, isOk, reason }
  if (!isAckValid(sentTo.signKey, acked, fieldOf(header, 'sig'))) {
    return { isOk: false, reason: 'unverified' }
  }
  return isOk ? { isOk } : { isOk, reason: reason ?? 'refused' }
}
