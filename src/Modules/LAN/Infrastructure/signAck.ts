import { createPrivateKey, sign } from 'node:crypto'
import type { Acked } from './Acked'
import { ackMessage } from './ackMessage'

// Signed by the recipient over what it received, so only the real key holder
// can claim delivery.
export function signAck(priv: { readonly sign: string }, acked: Acked): string {
  return sign(null, ackMessage(acked), createPrivateKey(priv.sign)).toString('base64')
}
