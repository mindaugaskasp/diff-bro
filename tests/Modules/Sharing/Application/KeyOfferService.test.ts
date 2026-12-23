import { describe, expect, it } from 'vitest'
import { groupedFingerprint } from '../../../../src/Modules/Sharing/Domain/PublicKey/groupedFingerprint'
import { KeyOfferService } from '../../../../src/Modules/Sharing/Application/KeyOfferService'
import type { KeptIdentity } from '../../../../src/Modules/Sharing/Domain/Identity/KeptIdentity'
import { KEY_FORMAT } from '../../../../src/Modules/Sharing/Domain/PublicKey/keyFormat'
import { encodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/encodePublicKey'
import { keyReader } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/keyReader'
import { newIdentityKeys } from '../../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys'
import { signRotation } from '../../../../src/Modules/Sharing/Infrastructure/Rotation/signRotation'
import {
  type World,
  desktopOver,
  newWorld,
  storeOver,
  translate,
  trustOver,
  trustedPeer
} from './sharingWorld'

const PATH = '/in/peer.diffbrokey'

// The reader over files held in memory: a path names an envelope.
function offersOver(world: World): KeyOfferService {
  const keyAt = (path: string): ReturnType<typeof keyReader.keyAt> => {
    const text = world.texts.get(path)
    if (text === undefined) return Promise.reject(new Error('missing'))
    const read = keyReader.keyIn(text)
    return Promise.resolve(read.defaultLabel === '' ? { ...read, defaultLabel: 'peer' } : read)
  }
  return new KeyOfferService({
    identity: storeOver(world),
    trust: trustOver(world),
    reader: { ...keyReader, keyAt },
    desktop: desktopOver(world),
    translate
  })
}

const envelopeOf = ({ pub }: KeptIdentity, label?: string): string =>
  encodePublicKey({ ...pub, format: KEY_FORMAT, ...(label === undefined ? {} : { label }) })

// A key that says it took over from another, signed by both.
function rotatedFrom(previous: KeptIdentity): KeptIdentity {
  const next = newIdentityKeys()
  const rotation = signRotation({
    oldPriv: previous.priv,
    oldFp: previous.pub.fingerprint,
    newPriv: next.priv,
    newFp: next.pub.fingerprint
  })
  return { priv: next.priv, pub: { ...next.pub, rotation } }
}

describe('KeyOfferService', () => {
  it('offers a picked key file without storing it', async () => {
    const peer = newIdentityKeys()
    const world = { ...newWorld(), picked: PATH }
    world.texts.set(PATH, envelopeOf(peer, 'Ben'))
    const offered = await offersOver(world).pickedKey()
    expect(offered).toMatchObject({
      ok: true,
      value: { fingerprint: peer.pub.fingerprint, defaultLabel: 'Ben', vouchedBy: null }
    })
    expect(offered.ok && offered.value.key).toMatchObject({
      sign: peer.pub.sign,
      box: peer.pub.box
    })
    expect(world.trusted).toEqual([])
    expect(world.shown).toEqual([
      {
        title: 't:dialog.addTrustedKey',
        filterName: 't:fileFilter.publicKey',
        extension: 'diffbrokey'
      }
    ])
  })

  it('offers nothing when the dialog is closed', async () => {
    expect(await offersOver(newWorld()).pickedKey()).toEqual({ ok: false, error: 'cancelled' })
  })

  it.each([[PATH], [7], [undefined]])(
    'refuses the dropped path %j a window was never handed',
    async (path) => {
      const world = newWorld()
      world.texts.set(PATH, envelopeOf(newIdentityKeys()))
      expect(await offersOver(world).droppedKey(path)).toEqual({
        ok: false,
        error: 'not-permitted'
      })
    }
  )

  it('offers a dropped key file a window was handed', async () => {
    const peer = newIdentityKeys()
    const world = newWorld()
    world.readable.add(PATH)
    world.texts.set(PATH, envelopeOf(peer))
    expect(await offersOver(world).droppedKey(PATH)).toMatchObject({
      ok: true,
      value: { fingerprint: peer.pub.fingerprint, defaultLabel: 'peer' }
    })
  })

  it('says a file that is no key is not one', async () => {
    const world = { ...newWorld(), picked: PATH }
    world.texts.set(PATH, 'hello')
    expect(await offersOver(world).pickedKey()).toEqual({ ok: false, error: 'not-a-key' })
    world.texts.delete(PATH)
    expect(await offersOver(world).pickedKey()).toEqual({ ok: false, error: 'not-a-key' })
  })

  it('offers a key on the clipboard, and says when there is none', async () => {
    const peer = newIdentityKeys()
    const world = newWorld()
    expect(await offersOver(world).clipboardKey()).toEqual({ ok: false, error: 'no-key' })
    world.clipboard = `\n  ${envelopeOf(peer, 'Ben')}\n`
    expect(await offersOver(world).clipboardKey()).toMatchObject({
      ok: true,
      value: { fingerprint: peer.pub.fingerprint, defaultLabel: 'Ben' }
    })
  })

  it('says a clipboard key whose name is too long is that, not no key', async () => {
    const world = newWorld()
    world.clipboard = envelopeOf(newIdentityKeys(), 'x'.repeat(41))
    expect(await offersOver(world).clipboardKey()).toEqual({ ok: false, error: 'name-too-long' })
  })

  it("never offers or trusts this machine's own key", async () => {
    const world = newWorld()
    const own = await storeOver(world).identity()
    world.clipboard = envelopeOf(own)
    const offers = offersOver(world)
    expect(await offers.clipboardKey()).toEqual({ ok: false, error: 'own-key' })
    const key = { format: KEY_FORMAT, sign: own.pub.sign, box: own.pub.box }
    expect(await offers.trust(key, 'Me')).toEqual({ ok: false, error: 'own-key' })
    expect(world.trusted).toEqual([])
  })

  it('trusts a named key under a fingerprint recomputed from its material', async () => {
    const peer = newIdentityKeys()
    const world = newWorld()
    const key = { format: KEY_FORMAT, sign: peer.pub.sign, box: peer.pub.box, fingerprint: 'lie' }
    expect(await offersOver(world).trust(key, ' Ben ')).toEqual({
      ok: true,
      value: { label: 'Ben', fingerprint: peer.pub.fingerprint, vouchedBy: null }
    })
    expect(world.trusted).toMatchObject([
      { fingerprint: peer.pub.fingerprint, label: 'Ben', sign: peer.pub.sign, box: peer.pub.box }
    ])
  })

  it('asks the person, in main, under the name and the fingerprint it recomputed', async () => {
    const peer = newIdentityKeys()
    const world = newWorld()
    const key = { format: KEY_FORMAT, sign: peer.pub.sign, box: peer.pub.box, fingerprint: 'lie' }
    await offersOver(world).trust(key, ' Ben ')
    expect(world.confirmed).toEqual([
      {
        message: 't:dialog.trustKey.message',
        detail: `Ben\n${groupedFingerprint(peer.pub.fingerprint)}`,
        confirmLabel: 't:dialog.trustKey.confirm'
      }
    ])
  })

  it('stores nothing when the person says no', async () => {
    const peer = newIdentityKeys()
    const world = { ...newWorld(), isConfirming: false }
    const key = { format: KEY_FORMAT, sign: peer.pub.sign, box: peer.pub.box }
    expect(await offersOver(world).trust(key, 'Ben')).toEqual({ ok: false, error: 'cancelled' })
    expect(world.trusted).toEqual([])
  })

  it('asks nothing about a key it would refuse anyway', async () => {
    const world = newWorld()
    world.trusted = [trustedPeer('Ana').entry]
    const { pub } = newIdentityKeys()
    const offers = offersOver(world)
    await offers.trust({ format: KEY_FORMAT, sign: pub.sign, box: pub.box }, 'ana')
    await offers.trust({ format: 'other/9', sign: 's', box: 'b' }, 'Ben')
    expect(world.confirmed).toEqual([])
  })

  it.each([
    ['nothing', undefined],
    ['a format this release does not take', { format: 'other/9', sign: 's', box: 'b' }],
    ['no signing key', { format: KEY_FORMAT, sign: '', box: 'b' }],
    ['an agreement key that is no text', { format: KEY_FORMAT, sign: 's', box: 7 }]
  ])('does not trust %s', async (...[, key]) => {
    const world = newWorld()
    expect(await offersOver(world).trust(key, 'Ben')).toEqual({ ok: false, error: 'not-a-key' })
    expect(world.trusted).toEqual([])
  })

  it('does not trust a key under a name another key wears, or under none', async () => {
    const world = newWorld()
    world.trusted = [trustedPeer('Ana').entry]
    const { pub } = newIdentityKeys()
    const key = { format: KEY_FORMAT, sign: pub.sign, box: pub.box }
    const offers = offersOver(world)
    expect(await offers.trust(key, 'ana')).toEqual({ ok: false, error: 'name-taken' })
    expect(await offers.trust(key, '')).toEqual({ ok: false, error: 'name-empty' })
    expect(world.trusted).toHaveLength(1)
  })

  it('names the trusted key that signed a rotation record', async () => {
    const world = newWorld()
    const ana = trustedPeer('Ana')
    world.trusted = [ana.entry]
    const next = rotatedFrom(ana.identity)
    const offers = offersOver(world)
    expect(await offers.vouchedBy(next.pub)).toBe('Ana')
    world.clipboard = envelopeOf(next)
    expect(await offers.clipboardKey()).toMatchObject({ ok: true, value: { vouchedBy: 'Ana' } })
    const key = { ...next.pub, format: KEY_FORMAT }
    expect(await offers.trust(key, 'Ana 2')).toMatchObject({
      ok: true,
      value: { vouchedBy: 'Ana' }
    })
  })

  it('names the voucher by fingerprint when it has no name', async () => {
    const world = newWorld()
    const ana = trustedPeer('')
    world.trusted = [ana.entry]
    const voucher = await offersOver(world).vouchedBy(rotatedFrom(ana.identity).pub)
    expect(voucher).toBe(ana.identity.pub.fingerprint)
  })

  it('takes the old signing key from the trust store, never from the key offered', async () => {
    const world = newWorld()
    const ana = trustedPeer('Ana')
    const next = rotatedFrom(ana.identity)
    const offers = offersOver(world)
    expect(await offers.vouchedBy(next.pub)).toBeNull()
    world.trusted = [{ ...ana.entry, sign: newIdentityKeys().pub.sign }]
    expect(await offers.vouchedBy(next.pub)).toBeNull()
    world.trusted = [{ ...ana.entry, sign: '' }]
    expect(await offers.vouchedBy(next.pub)).toBeNull()
  })

  it.each([
    ['no record', {}],
    ['a record that names no key', { rotation: { from: '' } }],
    ['no key material', { rotation: { from: 'fp' }, sign: '', box: 'b' }]
  ])('has no voucher for a key with %s', async (...[, key]) => {
    const world = newWorld()
    world.trusted = [{ fingerprint: 'fp', label: 'Ana', sign: 's', box: 'b' }]
    expect(await offersOver(world).vouchedBy(key)).toBeNull()
    expect(await offersOver(world).vouchedBy(null)).toBeNull()
  })
})
