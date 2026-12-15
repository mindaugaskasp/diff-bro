import { describe, expect, it } from 'vitest'
import { KeyHandoutService } from '../../../../src/Modules/Sharing/Application/KeyHandoutService'
import { KeyNameError } from '../../../../src/Modules/Sharing/Domain/KeyName/KeyNameError'
import { decodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/decodePublicKey'
import { encodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/encodePublicKey'
import {
  type World,
  desktopOver,
  newWorld,
  shareFilesOver,
  storeOver,
  translate
} from './sharingWorld'

function handoutOver(world: World): KeyHandoutService {
  return new KeyHandoutService({
    identity: storeOver(world),
    desktop: desktopOver(world),
    files: shareFilesOver(world),
    encodeKey: encodePublicKey,
    translate
  })
}

describe('KeyHandoutService', () => {
  it('writes the public key under its name, and keeps the name for next time', async () => {
    const world = { ...newWorld(), saved: '/out/ana.diffbrokey' }
    const told = await handoutOver(world).exportKey('  Ana K  ')
    const { pub } = await storeOver(world).identity()
    expect(told).toEqual({
      ok: true,
      value: { path: '/out/ana.diffbrokey', fingerprint: pub.fingerprint }
    })
    expect(pub.label).toBe('Ana K')
    expect(decodePublicKey(world.texts.get('/out/ana.diffbrokey'))).toMatchObject({
      sign: pub.sign,
      box: pub.box,
      label: 'Ana K'
    })
    expect(world.shown).toEqual([
      {
        title: 't:dialog.exportPublicKey',
        filterName: 't:fileFilter.publicKey',
        extension: 'diffbrokey',
        defaultName: 'Ana-K-diffbro-key.diffbrokey'
      }
    ])
  })

  it('hands out under the name already kept when it is given none', async () => {
    const world = { ...newWorld(), saved: '/out/key' }
    await handoutOver(world).copyKey('Ana')
    const changes = world.changes
    await handoutOver(world).exportKey(undefined)
    expect(world.shown[0]).toMatchObject({ defaultName: 'Ana-diffbro-key.diffbrokey' })
    expect(world.changes).toBe(changes)
  })

  it('writes nothing when the dialog is closed', async () => {
    const world = newWorld()
    expect(await handoutOver(world).exportKey('Ana')).toEqual({ ok: false, error: 'cancelled' })
    expect(world.texts.size).toBe(0)
  })

  it('copies the same envelope the file carries', async () => {
    const world = newWorld()
    const told = await handoutOver(world).copyKey('Ana')
    const { pub } = await storeOver(world).identity()
    expect(told).toEqual({ fingerprint: pub.fingerprint })
    expect(world.clipboard).toBe(encodePublicKey(pub))
  })

  it.each([
    [undefined, 'name-empty'],
    ['   ', 'name-empty'],
    ['x'.repeat(41), 'name-too-long']
  ])('refuses to hand out under the name %j', async (label, code) => {
    const world = { ...newWorld(), saved: '/out/key' }
    const refused = handoutOver(world).exportKey(label)
    await expect(refused).rejects.toBeInstanceOf(KeyNameError)
    await expect(handoutOver(world).copyKey(label)).rejects.toMatchObject({ code })
    expect(world.shown).toEqual([])
    expect(world.clipboard).toBe('')
  })
})
