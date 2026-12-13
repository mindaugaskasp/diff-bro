import { timingSafeEqual } from 'node:crypto'
import type { Grant } from '../Domain/Grant/Grant'
import { GRANT_OFF } from '../Domain/Grant/grantOff'
import { scopesFrom } from '../Domain/Grant/scopesFrom'
import { grantMac } from './grantMac'

interface Kept {
  readonly scopes: unknown
  readonly signedAt: number
  readonly mac: string
}

function fieldOf(record: unknown, name: string): unknown {
  return typeof record === 'object' && record !== null ? Reflect.get(record, name) : undefined
}

// A record that is switched on and has the shape of one, or null.
function keptOn(record: unknown): Kept | null {
  const [scopes, signedAt, mac] = ['scopes', 'at', 'mac'].map((name) => fieldOf(record, name))
  if (fieldOf(record, 'enabled') !== true || typeof scopes !== 'object' || scopes === null)
    return null
  return typeof signedAt === 'number' && typeof mac === 'string' ? { scopes, signedAt, mac } : null
}

function isAuthentic(key: Uint8Array, { scopes, signedAt, mac }: Kept): boolean {
  const signed = { isEnabled: true, scopes: scopesFrom(scopes), signedAt }
  const expected = Buffer.from(grantMac(key, signed))
  const given = Buffer.from(mac)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

// Off for a record that is missing, malformed, switched off, edited by hand or
// signed under another key.
export function verifyGrant(key: Uint8Array, record: unknown): Grant {
  const kept = keptOn(record)
  if (!kept || !isAuthentic(key, kept)) return GRANT_OFF
  return { isEnabled: true, scopes: scopesFrom(kept.scopes) }
}
