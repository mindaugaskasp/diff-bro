import { readFileSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type Sharing, newProfile, openSharing, removeProfile } from './glueSubject'
import {
  type Identity,
  KEY_FORMAT,
  encodedPublicKey,
  newIdentity,
  signedRotation
} from './sealingSubject'

const world = { profile: '' }
const ana = newIdentity()
const ben = newIdentity()
const keyOf = (identity: Identity): object => ({
  format: KEY_FORMAT,
  sign: identity.pub.sign,
  box: identity.pub.box
})
const anaFp = ana.pub.fingerprint
const benFp = ben.pub.fingerprint

const fresh = (): Promise<Sharing> => openSharing(world.profile)

// A key file on disk, as a peer would send it.
function keyFileOf(sharing: Sharing, name: string, key: object): string {
  const path = sharing.fileAt(name)
  writeFileSync(path, encodedPublicKey(key))
  return path
}

async function trusting(): Promise<Sharing> {
  const sharing = await fresh()
  await sharing.trustKey(keyOf(ana), 'Ana')
  await sharing.trustKey(keyOf(ben), 'Ben')
  return sharing
}

beforeEach(() => {
  world.profile = newProfile()
})
afterEach(() => {
  removeProfile(world.profile)
})

describe('a key that must not be trusted', () => {
  it.each([
    ['an older format', { ...keyOf(ana), format: 'diffbro-key/1' }],
    ['no signing key', { ...keyOf(ana), sign: '' }],
    ['no agreement key', { ...keyOf(ana), box: undefined }],
    ['nothing', null],
    ['text', 'key']
  ])('is refused as no key with %s, and nothing is stored', async (_what, key) => {
    const sharing = await fresh()
    expect(await sharing.trustKey(key, 'Ana')).toEqual({ refusal: 'not-a-key' })
    expect(await sharing.trustStore()).toEqual([])
  })

  it('is refused when it is this machine’s own, however it arrives', async () => {
    const sharing = await fresh()
    const own = await sharing.identity()
    const mine = 'refusal' in own ? {} : own.pub
    expect(await sharing.trustKey(mine, 'Me')).toEqual({ refusal: 'own-key' })
    sharing.script.openPath = keyFileOf(sharing, 'mine.diffbrokey', mine)
    expect(await sharing.pickKeyFile()).toEqual({ refusal: 'own-key' })
    sharing.script.clipboardText = encodedPublicKey(mine)
    expect(await sharing.peekClipboardKey()).toEqual({ refusal: 'own-key' })
    expect(await sharing.trustStore()).toEqual([])
  })

  it.each([
    ['no name', '', 'name-empty'],
    ['a name of only spaces', '   ', 'name-empty'],
    ['a name over forty characters', 'x'.repeat(41), 'name-too-long'],
    ['a name another key wears', ' ana ', 'name-taken']
  ])('is refused under %s', async (_what, label, refusal) => {
    const sharing = await fresh()
    await sharing.trustKey(keyOf(ana), 'Ana')
    expect(await sharing.trustKey(keyOf(ben), label)).toEqual({ refusal })
    expect((await sharing.trustStore()).map((entry) => entry['label'])).toEqual(['Ana'])
  })

  it('is filed under the fingerprint its keys give, whatever one it states', async () => {
    const sharing = await fresh()
    const lying = { ...keyOf(ana), fingerprint: benFp }
    expect(await sharing.trustKey(lying, 'Ana')).toMatchObject({ fingerprint: anaFp })
    expect((await sharing.trustStore())[0]).toMatchObject({ fingerprint: anaFp })
  })

  it('is not read from a path a window was never handed', async () => {
    const sharing = await fresh()
    const path = keyFileOf(sharing, 'ana.diffbrokey', keyOf(ana))
    expect(await sharing.readKeyFile(path)).toEqual({ refusal: 'not-permitted' })
    expect(await sharing.readKeyFile(null)).toEqual({ refusal: 'not-permitted' })
  })

  it.each([
    ['prose', 'here is my key', 'not-a-key'],
    ['an older format', encodedPublicKey({ ...keyOf(ana), format: 'diffbro-key/1' }), 'not-a-key'],
    [
      'a name over forty characters',
      encodedPublicKey({ ...keyOf(ana), label: 'x'.repeat(41) }),
      'name-too-long'
    ],
    ['a file over the size cap', `dbk1:${'A'.repeat(64 * 1024)}`, 'not-a-key']
  ])('is not offered from a key file holding %s', async (_what, text, refusal) => {
    const sharing = await fresh()
    const path = sharing.fileAt('odd.diffbrokey')
    writeFileSync(path, text)
    sharing.script.openPath = path
    sharing.script.readable.add(path)
    expect(await sharing.pickKeyFile()).toEqual({ refusal })
    expect(await sharing.readKeyFile(path)).toEqual({ refusal })
  })

  it('is not offered from a file that is not there', async () => {
    const sharing = await fresh()
    sharing.script.openPath = sharing.fileAt('missing.diffbrokey')
    expect(await sharing.pickKeyFile()).toEqual({ refusal: 'not-a-key' })
  })

  it.each([
    ['nothing', '', 'no-key'],
    ['prose', 'see you at lunch', 'no-key'],
    [
      'a name over forty characters',
      encodedPublicKey({ ...keyOf(ana), label: 'x'.repeat(41) }),
      'name-too-long'
    ]
  ])('is not offered from a clipboard holding %s', async (_what, text, refusal) => {
    const sharing = await fresh()
    sharing.script.clipboardText = text
    expect(await sharing.peekClipboardKey()).toEqual({ refusal })
  })
})

describe('offering a key to be named', () => {
  const offer = { key: keyOf(ana), fingerprint: anaFp, defaultLabel: 'Ana', vouchedBy: null }

  it('reads a picked key file, and stores nothing until it is named', async () => {
    const sharing = await fresh()
    sharing.script.openPath = keyFileOf(sharing, 'whatever.diffbrokey', {
      ...ana.pub,
      label: 'Ana'
    })
    expect(await sharing.pickKeyFile()).toEqual(offer)
    expect(sharing.script.dialogs[0]).toMatchObject({
      properties: ['openFile'],
      filters: [{ extensions: ['diffbrokey'] }]
    })
    expect(await sharing.trustStore()).toEqual([])
  })

  it('answers that the picker was closed', async () => {
    expect(await (await fresh()).pickKeyFile()).toEqual({ isCancelled: true })
  })

  it('reads a dropped key file the same way', async () => {
    const sharing = await fresh()
    const path = keyFileOf(sharing, 'dropped.diffbrokey', { ...ana.pub, label: 'Ana' })
    sharing.script.readable.add(path)
    expect(await sharing.readKeyFile(path)).toEqual(offer)
  })

  it('offers the file’s own name for a key that carries none', async () => {
    const sharing = await fresh()
    sharing.script.openPath = keyFileOf(sharing, 'Ana from work.DIFFBROKEY', keyOf(ana))
    expect(await sharing.pickKeyFile()).toMatchObject({ defaultLabel: 'Ana from work' })
  })

  it('reads a key off the clipboard, with no name where the key carries none', async () => {
    const sharing = await fresh()
    sharing.script.clipboardText = `\`\`\`\n${encodedPublicKey({ ...ana.pub, label: 'Ana' })}\n\`\`\``
    expect(await sharing.peekClipboardKey()).toEqual(offer)
    sharing.script.clipboardText = encodedPublicKey(keyOf(ana))
    expect(await sharing.peekClipboardKey()).toMatchObject({ defaultLabel: '' })
    expect(await sharing.trustStore()).toEqual([])
  })
})

describe('who vouches for a rotated key', () => {
  const benNext = newIdentity()
  const rotated = { ...keyOf(benNext), rotation: signedRotation(ben, benNext, 5) }

  it('is the trusted key it rotated from, by the name that key is trusted under', async () => {
    const sharing = await trusting()
    expect(await sharing.vouchedBy(rotated)).toBe('Ben')
    sharing.script.clipboardText = encodedPublicKey(rotated)
    expect(await sharing.peekClipboardKey()).toMatchObject({ vouchedBy: 'Ben' })
    expect(await sharing.trustKey(rotated, 'Ben, new')).toMatchObject({ vouchedBy: 'Ben' })
  })

  it('is nobody when the key it rotated from is not trusted here', async () => {
    const sharing = await fresh()
    await sharing.trustKey(keyOf(ana), 'Ana')
    expect(await sharing.vouchedBy(rotated)).toBeNull()
  })

  it('is nobody for a record the trusted key did not sign, or one for another key', async () => {
    const sharing = await trusting()
    const forged = {
      ...keyOf(benNext),
      rotation: { ...signedRotation(ana, benNext, 5), from: benFp }
    }
    const borrowed = { ...keyOf(ana), rotation: rotated.rotation }
    expect(await sharing.vouchedBy(forged)).toBeNull()
    expect(await sharing.vouchedBy(borrowed)).toBeNull()
  })

  it.each([
    [keyOf(ana)],
    [{ ...keyOf(ana), rotation: {} }],
    [{ ...keyOf(ana), rotation: 'record' }],
    [null]
  ])('is nobody for %j, which carries no record', async (key) => {
    expect(await (await trusting()).vouchedBy(key)).toBeNull()
  })
})

describe('the trust store', () => {
  it('keeps a named key with its two public halves and when it was first trusted', async () => {
    const sharing = await fresh()
    const before = Date.now()
    expect(await sharing.trustKey(keyOf(ana), '  Ana   Jones ')).toEqual({
      label: 'Ana Jones',
      fingerprint: anaFp,
      vouchedBy: null
    })
    const [entry] = await sharing.trustStore()
    expect(entry).toMatchObject({
      fingerprint: anaFp,
      label: 'Ana Jones',
      sign: ana.pub.sign,
      box: ana.pub.box
    })
    expect(Object.keys(entry ?? {}).toSorted()).toEqual([
      'addedAt',
      'box',
      'fingerprint',
      'label',
      'sign'
    ])
    expect(Number(entry?.['addedAt'])).toBeGreaterThanOrEqual(before)
    expect(readFileSync(sharing.fileAt('trusted-keys.json'), 'utf8')).toBe(
      JSON.stringify([entry], null, 2)
    )
  })

  it('replaces a key trusted again, keeping when it was first trusted and its address', async () => {
    const sharing = await trusting()
    await sharing.setTrustedEmail(anaFp, 'ana@example.com')
    const [first] = await sharing.trustStore()
    await sharing.trustKey(keyOf(ana), 'Ana J')
    const store = await sharing.trustStore()
    expect(store).toHaveLength(2)
    expect(store.at(-1)).toMatchObject({
      label: 'Ana J',
      addedAt: first?.['addedAt'],
      email: 'ana@example.com'
    })
  })

  it('shows a window the name, the fingerprint and the address, never key material', async () => {
    const sharing = await trusting()
    await sharing.setTrustedEmail(benFp, 'ben@example.com')
    expect(await sharing.trustedRows()).toEqual([
      { fingerprint: anaFp, label: 'Ana', email: null },
      { fingerprint: benFp, label: 'Ben', email: 'ben@example.com' }
    ])
  })

  it.each([
    ['is not there', null],
    ['is not JSON', 'not json'],
    ['holds no list', '{"keys":[]}']
  ])('is empty when its file %s', async (_what, text) => {
    const sharing = await fresh()
    if (text !== null) writeFileSync(sharing.fileAt('trusted-keys.json'), text)
    expect(await sharing.trustStore()).toEqual([])
    expect(await sharing.trustedRows()).toEqual([])
  })

  it('renames a key, tidied, keeping its address', async () => {
    const sharing = await trusting()
    await sharing.setTrustedEmail(anaFp, 'ana@example.com')
    expect(await sharing.renameTrusted(anaFp, '  Ana   J ')).toEqual({
      label: 'Ana J',
      fingerprint: anaFp
    })
    expect((await sharing.trustedRows())[0]).toEqual({
      fingerprint: anaFp,
      label: 'Ana J',
      email: 'ana@example.com'
    })
    expect(await sharing.renameTrusted(anaFp, 'ANA J')).toEqual({
      label: 'ANA J',
      fingerprint: anaFp
    })
  })

  it.each([
    ['a key that is not trusted', 'ff', 'Cy', 'unknown'],
    ['no name', anaFp, '', 'name-empty'],
    ['a name over forty characters', anaFp, 'x'.repeat(41), 'name-too-long'],
    ['a name another key wears', anaFp, 'ben', 'name-taken']
  ])('does not rename to or for %s', async (...[, fingerprint, label, refusal]) => {
    const sharing = await trusting()
    expect(await sharing.renameTrusted(fingerprint, label)).toEqual({ refusal })
    expect((await sharing.trustedRows()).map((row) => row.label)).toEqual(['Ana', 'Ben'])
  })

  it('keeps an address trimmed, and clears it for an empty one', async () => {
    const sharing = await trusting()
    expect(await sharing.setTrustedEmail(anaFp, '  ana@example.com ')).toEqual({
      fingerprint: anaFp,
      email: 'ana@example.com'
    })
    expect(await sharing.setTrustedEmail(anaFp, '')).toEqual({ fingerprint: anaFp, email: null })
    expect(Object.keys((await sharing.trustStore())[0] ?? {})).not.toContain('email')
  })

  it.each([
    'ana@example.com\nBcc: eve@example.com',
    'ana@example.com, eve@example.com',
    'ana@example.com; eve@example.com',
    '<ana@example.com>',
    'not an address',
    'ana @example.com'
  ])('refuses the address %j, and keeps the one it had', async (email) => {
    const sharing = await trusting()
    await sharing.setTrustedEmail(anaFp, 'ana@example.com')
    expect(await sharing.setTrustedEmail(anaFp, email)).toEqual({ refusal: 'bad-email' })
    expect((await sharing.trustedRows())[0]?.email).toBe('ana@example.com')
  })

  it('keeps no address for a key that is not trusted', async () => {
    expect(await (await trusting()).setTrustedEmail('ff', 'cy@example.com')).toEqual({
      refusal: 'unknown'
    })
  })

  it('removes a key, and says when there was none to remove', async () => {
    const sharing = await trusting()
    expect(await sharing.removeTrusted(anaFp)).toEqual({})
    expect((await sharing.trustedRows()).map((row) => row.label)).toEqual(['Ben'])
    expect(await sharing.removeTrusted(anaFp)).toEqual({ refusal: 'unknown-recipient' })
  })
})

describe('addresses for a hand-off', () => {
  async function withAddresses(): Promise<Sharing> {
    const sharing = await trusting()
    await sharing.setTrustedEmail(anaFp, 'ana@example.com')
    await sharing.setTrustedEmail(benFp, 'ben@example.com')
    return sharing
  }

  it('come from the trust store, in the order asked, each key once', async () => {
    const sharing = await withAddresses()
    expect(await sharing.addressesFor([benFp, anaFp, benFp])).toEqual({
      to: [
        { label: 'Ben', email: 'ben@example.com' },
        { label: 'Ana', email: 'ana@example.com' }
      ]
    })
    expect(await sharing.addressesFor(anaFp)).toEqual({
      to: [{ label: 'Ana', email: 'ana@example.com' }]
    })
  })

  it.each([[[]], [['ff']], [[anaFp, 'ff']]])(
    'are refused for %j: someone asked for is not trusted',
    async (wanted) => {
      expect(await (await withAddresses()).addressesFor(wanted)).toEqual({
        refusal: 'unknown-recipient'
      })
    }
  )

  it('name who has no address, where one of those asked has none', async () => {
    const sharing = await withAddresses()
    await sharing.setTrustedEmail(benFp, '')
    expect(await sharing.addressesFor([anaFp, benFp])).toEqual({
      refusal: 'no-address',
      who: ['Ben']
    })
  })
})
