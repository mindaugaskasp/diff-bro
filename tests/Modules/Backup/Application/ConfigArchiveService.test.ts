import { describe, expect, it } from 'vitest'
import { ConfigArchiveService } from '../../../../src/Modules/Backup/Application/ConfigArchiveService'
import type { ArchiveCipher } from '../../../../src/Modules/Backup/Application/Ports/ArchiveCipher'
import { err } from '../../../../src/Shared/Kernel/err'
import type { KeyDeriver } from '../../../../src/Shared/Ports/KeyDeriver'

const COST = { N: 2, r: 1, p: 1 }

interface Desk {
  readonly service: ConfigArchiveService
  readonly derived: unknown[]
}

// A cipher that seals nothing: the plaintext travels as the ciphertext, and
// opening fails unless the key is the one it was sealed under.
function deskWith(costFrom: KeyDeriver['costFrom'] = () => COST): Desk {
  const derived: unknown[] = []
  const keyDeriver: KeyDeriver = {
    pinnedCost: COST,
    costFrom,
    deriveKey: (passphrase, salt, cost) => {
      derived.push([passphrase, Buffer.from(salt).toString('utf8'), cost])
      return Promise.resolve(Buffer.from(passphrase))
    }
  }
  const cipher: ArchiveCipher = {
    freshSalt: () => Buffer.from('SALT'),
    seal: (key, plaintext) => ({
      iv: Buffer.from('IV'),
      tag: Buffer.from(key),
      ciphertext: plaintext
    }),
    open: (key, sealed) => {
      if (!Buffer.from(key).equals(Buffer.from(sealed.tag))) throw new Error('bad tag')
      return sealed.ciphertext
    }
  }
  return { service: new ConfigArchiveService(keyDeriver, cipher), derived }
}

describe('ConfigArchiveService', () => {
  it('derives no key for an archive whose recorded cost is refused', async () => {
    const sealed = await deskWith().service.seal({ theme: 'nord' }, 'pw')
    const refusing = deskWith(() => null)
    await expect(refusing.service.open(sealed, 'pw')).resolves.toEqual(err('not-a-config-file'))
    expect(refusing.derived).toEqual([])
  })

  it('derives the key at the pinned cost to seal, and at the recorded cost to open', async () => {
    const sealing = deskWith()
    const sealed = await sealing.service.seal({ theme: 'nord' }, 'pw')
    expect(sealing.derived).toEqual([['pw', 'SALT', COST]])
    const recorded = { N: 4, r: 2, p: 1 }
    const opening = deskWith(() => recorded)
    await opening.service.open(sealed, 'pw')
    expect(opening.derived).toEqual([['pw', 'SALT', recorded]])
  })

  it('refuses an archive that opens to something that is not JSON', async () => {
    const { service } = deskWith()
    const envelope = {
      format: 'diffbro-config/1',
      kdf: COST,
      salt: Buffer.from('SALT').toString('base64'),
      iv: Buffer.from('IV').toString('base64'),
      tag: Buffer.from('pw').toString('base64'),
      ciphertext: Buffer.from('not json').toString('base64')
    }
    const blob = Buffer.from(JSON.stringify(envelope)).toString('base64')
    await expect(service.open(blob, 'pw')).resolves.toEqual(err('wrong-passphrase'))
  })
})
