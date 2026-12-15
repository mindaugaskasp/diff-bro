import type { GrantRecord } from '../Application/Ports/GrantSeal'
import type { Grant } from '../Domain/Grant/Grant'
import { scopesFrom } from '../Domain/Grant/scopesFrom'
import { grantMac } from './grantMac'

// The grant as it is kept on disk, under the names the file has always had.
export function signGrant(key: Uint8Array, grant: Grant, signedAt: number): GrantRecord {
  const scopes = scopesFrom(grant.scopes)
  const mac = grantMac(key, { isEnabled: grant.isEnabled, scopes, signedAt })
  return { enabled: grant.isEnabled, scopes, at: signedAt, mac }
}
