import { createHmac, hkdfSync } from 'node:crypto'
import type { Grant } from '../Domain/Grant/Grant'
import { SCOPES } from '../Domain/Grant/scopes'

export interface Signed {
  readonly isEnabled: boolean
  readonly scopes: Grant['scopes']
  readonly signedAt: number
}

// A key of its own, derived from the vault key: the grant's mark never shares
// one with anything the vault seals.
function grantKey(vaultKey: Uint8Array): Buffer {
  return Buffer.from(hkdfSync('sha256', vaultKey, Buffer.alloc(0), 'diffbro-claude-grant/1', 32))
}

// The scopes go in as a fixed, ordered list, so two records that say the same
// thing are marked the same.
function canonical({ isEnabled, scopes, signedAt }: Signed): string {
  const ordered = SCOPES.map((scope) => [scope, scopes[scope]])
  return JSON.stringify({ v: 1, enabled: isEnabled, scopes: ordered, at: signedAt })
}

export function grantMac(vaultKey: Uint8Array, signed: Signed): string {
  return createHmac('sha256', grantKey(vaultKey)).update(canonical(signed)).digest('base64')
}
