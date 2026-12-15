import { scrypt } from 'node:crypto'
import { promisify } from 'node:util'
import type { KdfCost, KeyDeriver } from '../../../Shared/Ports/KeyDeriver'
import { costFrom } from '../Domain/costFrom'
import { KEY_BYTES } from '../Domain/keyBytes'
import { PINNED_COST } from '../Domain/pinnedCost'
import { SCRYPT_MEMORY_CAP } from '../Domain/scryptMemoryCap'

const derive = promisify<string, Uint8Array, number, object, Buffer>(scrypt)

// Async, so a derivation does not freeze the event loop.
async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  cost: KdfCost = PINNED_COST
): Promise<Uint8Array> {
  return derive(passphrase, salt, KEY_BYTES, {
    N: cost.N,
    r: cost.r,
    p: cost.p,
    maxmem: SCRYPT_MEMORY_CAP
  })
}

// Passphrase key derivation for everything that seals under one.
export const scryptDeriver: KeyDeriver = { pinnedCost: PINNED_COST, costFrom, deriveKey }
