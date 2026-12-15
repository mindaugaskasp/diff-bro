import { describe, expect, it } from 'vitest'
import { lanSharingOf } from '../../../../src/App/MainProcess/LAN/lanSharingOf'
import type { LegacyLan } from '../../../../src/App/MainProcess/LAN/LegacyLan'
import { idleLegacyMain } from '../Legacy/idleLegacyMain'

function sharingReading(read: Partial<LegacyLan>): ReturnType<typeof lanSharingOf> {
  return lanSharingOf({ ...idleLegacyMain().lan, ...read })
}

describe('lanSharingOf', () => {
  it('refuses an identity whose keys could not be read', async () => {
    const sharing = sharingReading({ ['getIdentity']: () => Promise.resolve({ error: 'locked' }) })
    await expect(sharing.identity()).rejects.toThrow('the identity key could not be read')
  })

  it('answers the identity it read, field for field', async () => {
    const identity = { priv: { sign: 'S', box: 'B' }, pub: { fingerprint: 'FP', label: 'me' } }
    const sharing = sharingReading({ ['getIdentity']: () => Promise.resolve(identity) })
    await expect(sharing.identity()).resolves.toEqual(identity)
  })

  it('trusts no one when the trust store answers something other than keys', async () => {
    const unreadable = sharingReading({ ['readTrusted']: () => Promise.resolve({ error: 'gone' }) })
    await expect(unreadable.trustedKeys()).resolves.toEqual([])
    const keys = [{ fingerprint: 'FP', label: 'Ana', addedAt: 1 }]
    const readable = sharingReading({ ['readTrusted']: () => Promise.resolve(keys) })
    await expect(readable.trustedKeys()).resolves.toEqual(keys)
  })
})
