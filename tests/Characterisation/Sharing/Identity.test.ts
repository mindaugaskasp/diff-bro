import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type Sharing, WRAPPED_PREFIX, newProfile, openSharing, removeProfile } from './glueSubject'
import {
  type Identity,
  KEY_FORMAT,
  decodedPublicKey,
  fingerprintOf,
  isRotationValid,
  newIdentity
} from './sealingSubject'

const UNAVAILABLE = { refusal: 'identity-unavailable' }
const world = { profile: '' }

const fresh = (): Promise<Sharing> => openSharing(world.profile)
const textAt = (path: string): string => readFileSync(path, 'utf8')

async function identityOf(sharing: Sharing): Promise<Identity> {
  const identity = await sharing.identity()
  if ('refusal' in identity) throw new Error(identity.refusal)
  return identity
}

beforeEach(() => {
  world.profile = newProfile()
})
afterEach(() => {
  removeProfile(world.profile)
})

describe('an identity that must not be used, made or replaced', () => {
  it.each(['identity.key', 'identity.pub'])(
    'is refused, and not made again, when only %s is missing',
    async (missing) => {
      const first = await fresh()
      await first.identity()
      const kept = missing === 'identity.key' ? 'identity.pub' : 'identity.key'
      const before = textAt(first.fileAt(kept))
      writeFileSync(first.fileAt(missing), 'x')
      const { rmSync } = await import('node:fs')
      rmSync(first.fileAt(missing))
      const sharing = await fresh()
      expect(await sharing.identity()).toEqual({ refusal: 'identity unavailable' })
      expect(existsSync(sharing.fileAt(missing))).toBe(false)
      expect(textAt(sharing.fileAt(kept))).toBe(before)
    }
  )

  it('is refused when the private half is plain while the keychain works: it may be planted', async () => {
    const planted = newIdentity()
    const sharing = await fresh()
    writeFileSync(sharing.fileAt('identity.key'), `plain:${JSON.stringify(planted.priv)}`)
    writeFileSync(sharing.fileAt('identity.pub'), JSON.stringify(planted.pub))
    expect(await sharing.identity()).toEqual({ refusal: 'identity unavailable' })
    expect(await sharing.fingerprint()).toBeNull()
    expect(textAt(sharing.fileAt('identity.key'))).toContain('plain:')
  })

  it.each([
    ['a private half that is not wrapped', 'identity.key', 'garbage'],
    ['a public half that is not JSON', 'identity.pub', 'not json']
  ])('is refused with %s, and the file is left', async (_what, file, text) => {
    const first = await fresh()
    await first.identity()
    writeFileSync(first.fileAt(file), text)
    const sharing = await fresh()
    expect(await sharing.identity()).toEqual({ refusal: 'identity unavailable' })
    expect(textAt(sharing.fileAt(file))).toBe(text)
  })

  it('answers every channel that needs it while the keychain is locked, and works once it is not', async () => {
    const first = await fresh()
    const made = await identityOf(first)
    const sharing = await fresh()
    sharing.script.isKeychainLocked = true
    expect(await sharing.fingerprint()).toBeNull()
    expect(await sharing.label()).toBe('')
    expect(await sharing.rotate()).toEqual(UNAVAILABLE)
    expect(await sharing.exportKey('Ana')).toEqual(UNAVAILABLE)
    expect(await sharing.copyKey('Ana')).toEqual(UNAVAILABLE)
    expect(await sharing.exportDiff({}, [])).toEqual(UNAVAILABLE)
    expect(await sharing.importDiffAt('/x')).toEqual({ refusal: 'not-permitted' })
    expect(sharing.script.dialogs).toEqual([])
    // The archive asks where to write first, and only then for the identity.
    expect(await sharing.backupConfig({}, 'passphrase')).toEqual({ isCancelled: true })
    sharing.script.savePath = sharing.fileAt('backup.diffbroconf')
    expect(await sharing.backupConfig({}, 'passphrase')).toEqual(UNAVAILABLE)
    expect(sharing.script.sealedConfigs).toEqual([])
    sharing.script.isKeychainLocked = false
    expect(await sharing.fingerprint()).toBe(made.pub.fingerprint)
  })
})

describe('this machine’s identity', () => {
  it('is made on first use: two files, the private half wrapped by the keychain', async () => {
    const sharing = await fresh()
    const { priv, pub } = await identityOf(sharing)
    expect(pub).toEqual({
      format: KEY_FORMAT,
      sign: pub.sign,
      box: pub.box,
      fingerprint: fingerprintOf(pub.sign, pub.box)
    })
    const kept = textAt(sharing.fileAt('identity.key'))
    expect(kept.startsWith(WRAPPED_PREFIX)).toBe(true)
    expect(kept).not.toContain('PRIVATE KEY')
    expect(JSON.parse(Buffer.from(kept.slice(WRAPPED_PREFIX.length), 'hex').toString())).toEqual(
      priv
    )
    expect(textAt(sharing.fileAt('identity.pub'))).toBe(JSON.stringify(pub, null, 2))
    expect(sharing.script.identityChanges).toBe(1)
  })

  it.skipIf(process.platform === 'win32')(
    'keeps the private half private to this user',
    async () => {
      const sharing = await fresh()
      await sharing.identity()
      expect(statSync(sharing.fileAt('identity.key')).mode & 0o777).toBe(0o600)
    }
  )

  it('is the same every time it is asked, and to the next launch', async () => {
    const sharing = await fresh()
    const made = await identityOf(sharing)
    expect(await sharing.identity()).toEqual(made)
    expect(await sharing.fingerprint()).toBe(made.pub.fingerprint)
    const next = await fresh()
    expect(await next.identity()).toEqual(made)
    expect(next.script.identityChanges).toBe(0)
  })

  it('is kept plain, and marked so, where there is no keychain', async () => {
    const sharing = await fresh()
    sharing.script.hasKeychain = false
    const { priv } = await identityOf(sharing)
    expect(textAt(sharing.fileAt('identity.key'))).toBe(`plain:${JSON.stringify(priv)}`)
    const next = await openSharing(world.profile, sharing.script)
    expect((await identityOf(next)).priv).toEqual(priv)
  })

  it('is brought up to the current format with the same keys, its name and its record kept', async () => {
    const first = await fresh()
    const made = await identityOf(first)
    const older = {
      ...made.pub,
      format: 'diffbro-key/1',
      fingerprint: 'abcdef0123456789',
      label: 'Ana',
      rotation: { from: 'x' }
    }
    writeFileSync(first.fileAt('identity.pub'), JSON.stringify(older))
    const sharing = await fresh()
    const upgraded = { ...older, format: KEY_FORMAT, fingerprint: made.pub.fingerprint }
    expect((await identityOf(sharing)).pub).toEqual(upgraded)
    expect(JSON.parse(textAt(sharing.fileAt('identity.pub')))).toEqual(upgraded)
    expect(sharing.script.identityChanges).toBe(1)
  })

  it('has no name until its key is handed out under one', async () => {
    const sharing = await fresh()
    expect(await sharing.label()).toBe('')
    await sharing.copyKey('  Ana   Jones ')
    expect(await sharing.label()).toBe('Ana Jones')
    expect((await identityOf(await fresh())).pub).toMatchObject({ label: 'Ana Jones' })
  })
})

describe('rotating the key', () => {
  it('makes a new identity vouched for by the old, and keeps the old to open with', async () => {
    const sharing = await fresh()
    const previous = await identityOf(sharing)
    const rotated = await sharing.rotate()
    const current = await identityOf(sharing)
    expect(rotated).toEqual({ fingerprint: current.pub.fingerprint, retired: 1 })
    expect(current.pub.fingerprint).not.toBe(previous.pub.fingerprint)
    const record: unknown = Reflect.get(current.pub, 'rotation')
    expect(record).toMatchObject({ from: previous.pub.fingerprint, to: current.pub.fingerprint })
    expect(isRotationValid(record, previous.pub.sign, current.pub)).toBe(true)
    expect(await sharing.decryptionIdentities()).toEqual([current, previous])
    expect(await sharing.retiredCount()).toBe(1)
  })

  it('keeps the retired keys wrapped, private to this user, the newest first', async () => {
    const sharing = await fresh()
    const first = await identityOf(sharing)
    await sharing.rotate()
    const second = await identityOf(sharing)
    expect(await sharing.rotate()).toMatchObject({ retired: 2 })
    const kept = textAt(sharing.fileAt('retired-keys.key'))
    expect(kept.startsWith(WRAPPED_PREFIX)).toBe(true)
    expect(kept).not.toContain('PRIVATE KEY')
    const opening = await sharing.decryptionIdentities()
    expect(opening.slice(1).map((identity) => identity.pub.fingerprint)).toEqual([
      second.pub.fingerprint,
      first.pub.fingerprint
    ])
    expect(await (await fresh()).retiredCount()).toBe(2)
  })

  it('does not carry the name over: the new key is handed out under a name given again', async () => {
    const sharing = await fresh()
    await sharing.copyKey('Ana')
    await sharing.rotate()
    expect(await sharing.label()).toBe('')
    expect(await sharing.copyKey()).toEqual({ refusal: 'name-empty' })
  })

  it('destroys the retired keys only when asked to, and says how many', async () => {
    const sharing = await fresh()
    expect(await sharing.destroyRetired()).toEqual({ destroyed: 0 })
    await sharing.rotate()
    await sharing.rotate()
    expect(await sharing.destroyRetired()).toEqual({ destroyed: 2 })
    expect(existsSync(sharing.fileAt('retired-keys.key'))).toBe(false)
    expect(await sharing.retiredCount()).toBe(0)
    expect(await sharing.decryptionIdentities()).toHaveLength(1)
  })

  it.each([
    ['plain while the keychain works', (keys: string): string => `plain:${keys}`],
    ['not wrapped at all', (): string => 'garbage'],
    ['not a list', (): string => `${WRAPPED_PREFIX}${Buffer.from('{"priv":{}}').toString('hex')}`]
  ])('reads a retired-keys file that is %s as holding none', async (_what, written) => {
    const sharing = await fresh()
    const retired = newIdentity()
    writeFileSync(sharing.fileAt('retired-keys.key'), written(JSON.stringify([retired])))
    expect(await sharing.retiredCount()).toBe(0)
    expect(await sharing.decryptionIdentities()).toHaveLength(1)
  })

  it('passes over a retired entry with no agreement key or no fingerprint', async () => {
    const sharing = await fresh()
    const good = newIdentity()
    const entries = [
      good,
      { priv: { sign: 'x' }, pub: good.pub },
      { priv: good.priv, pub: {} },
      null
    ]
    const wrapped = WRAPPED_PREFIX + Buffer.from(JSON.stringify(entries)).toString('hex')
    writeFileSync(sharing.fileAt('retired-keys.key'), wrapped)
    expect(await sharing.retiredCount()).toBe(1)
  })
})

describe('handing out this machine’s public key', () => {
  it('writes it where the person chooses, under the name given, as an opaque envelope', async () => {
    const sharing = await fresh()
    const path = sharing.fileAt('handed-out.diffbrokey')
    sharing.script.savePath = path
    const { pub } = await identityOf(sharing)
    expect(await sharing.exportKey(' Ana ')).toEqual({ path, fingerprint: pub.fingerprint })
    expect(textAt(path).startsWith('dbk1:')).toBe(true)
    expect(decodedPublicKey(textAt(path))).toEqual({ ...pub, label: 'Ana' })
    expect(sharing.script.dialogs[0]).toMatchObject({
      defaultPath: 'Ana-diffbro-key.diffbrokey',
      filters: [{ extensions: ['diffbrokey'] }]
    })
  })

  it('keeps the name even when the dialog is closed, and writes no file', async () => {
    const sharing = await fresh()
    expect(await sharing.exportKey('Ana')).toEqual({ isCancelled: true })
    expect(await sharing.label()).toBe('Ana')
    expect(sharing.script.dialogs).toHaveLength(1)
  })

  it('puts the same envelope on the clipboard, under the name already kept', async () => {
    const sharing = await fresh()
    const { pub } = await identityOf(sharing)
    await sharing.copyKey('Ana')
    expect(await sharing.copyKey()).toEqual({ fingerprint: pub.fingerprint })
    expect(decodedPublicKey(sharing.script.clipboardText)).toEqual({ ...pub, label: 'Ana' })
    expect(sharing.script.clipboardText).not.toContain('PRIVATE')
  })

  it.each([
    ['no name, and none kept', undefined, 'name-empty'],
    ['an empty name', '   ', 'name-empty'],
    ['a name over forty characters', 'x'.repeat(41), 'name-too-long']
  ])('refuses %s before any dialog', async (_what, label, refusal) => {
    const sharing = await fresh()
    expect(await sharing.exportKey(label)).toEqual({ refusal })
    expect(await sharing.copyKey(label)).toEqual({ refusal })
    expect(sharing.script.dialogs).toEqual([])
    expect(sharing.script.clipboardText).toBe('')
  })

  it('names the key file after the name, or after the fingerprint where there is none to use', async () => {
    const sharing = await fresh()
    expect(sharing.keyFileName('Ana Jones', 'ff')).toBe('Ana-Jones-diffbro-key.diffbrokey')
    expect(sharing.keyFileName('  a/b\\c  ', 'ff')).toBe('a-b-c-diffbro-key.diffbrokey')
    expect(sharing.keyFileName('ana.jones_2', 'ff')).toBe('ana.jones_2-diffbro-key.diffbrokey')
    expect(sharing.keyFileName('', 'ff')).toBe('diffbro-public-key-ff.diffbrokey')
    expect(sharing.keyFileName('!!!', 'ff')).toBe('diffbro-public-key-ff.diffbrokey')
  })
})
