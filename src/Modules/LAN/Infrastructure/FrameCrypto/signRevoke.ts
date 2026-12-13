import { createPrivateKey, sign } from 'node:crypto'
import { revokeMessage } from './revokeMessage'

export interface Notice {
  readonly type: 'revoke'
  readonly fp: string
  // When it was signed.
  readonly at: number
  readonly sig: string
}

export function signRevoke(signing: {
  readonly priv: { readonly sign: string }
  readonly fp: string
  readonly recipient: string
  readonly when: number
}): Notice {
  const key = createPrivateKey(signing.priv.sign)
  const sig = sign(null, revokeMessage(signing), key).toString('base64')
  return { type: 'revoke', fp: signing.fp, at: signing.when, sig }
}
