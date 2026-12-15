import { mkdirSync, readFileSync, existsSync, statSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type Box, openText, sealText } from './cryptSubject'
import {
  type Refusal,
  WRAPPED_PREFIX,
  newFolder,
  openVault,
  removeFolder,
  resetKeychain
} from './keySubject'

const UNAVAILABLE = { refusal: 'vault-key-unavailable' }
const BAD_REQUEST = { refusal: 'bad-request' }
const world = { folder: '' }

const hexOf = (key: Uint8Array | Refusal): string =>
  'refusal' in key ? `refused: ${key.refusal}` : Buffer.from(key).toString('hex')
const sealedBox = (answer: Box | Refusal): Box =>
  'refusal' in answer ? { nonce: '', ciphertext: '' } : answer
const bytesOf = (key: Uint8Array | Refusal): Uint8Array =>
  'refusal' in key ? new Uint8Array(0) : key

beforeEach(() => {
  world.folder = newFolder()
  resetKeychain()
})
afterEach(() => {
  removeFolder(world.folder)
})

describe('a key that must not be used, made or replaced', () => {
  it('refuses a plain key file while the keychain works: it may have been planted', async () => {
    const vault = await openVault(world.folder)
    const planted = `plain:${Buffer.alloc(32, 7).toString('base64')}`
    writeFileSync(vault.keyFile, planted)
    expect(await vault.key()).toEqual(UNAVAILABLE)
    expect(await vault.existingKey()).toEqual(UNAVAILABLE)
    expect(readFileSync(vault.keyFile, 'utf8')).toBe(planted)
  })

  it('refuses a key the keychain will not unwrap, and leaves the file as it is', async () => {
    const first = await openVault(world.folder)
    await first.key()
    const kept = readFileSync(first.keyFile)
    const vault = await openVault(world.folder)
    vault.keychain.isLocked = true
    expect(await vault.key()).toEqual(UNAVAILABLE)
    expect(await vault.existingKey()).toEqual(UNAVAILABLE)
    expect(readFileSync(vault.keyFile).equals(kept)).toBe(true)
  })

  it('refuses a key file that is neither plain nor wrapped, and leaves it', async () => {
    const vault = await openVault(world.folder)
    writeFileSync(vault.keyFile, 'garbage')
    expect(await vault.key()).toEqual(UNAVAILABLE)
    expect(readFileSync(vault.keyFile, 'utf8')).toBe('garbage')
  })

  it('refuses an empty key file rather than making a new key over it', async () => {
    const vault = await openVault(world.folder)
    writeFileSync(vault.keyFile, '')
    expect(await vault.key()).toEqual(UNAVAILABLE)
    expect(readFileSync(vault.keyFile, 'utf8')).toBe('')
  })

  it('refuses when the key file cannot be read, and makes no new one', async () => {
    const vault = await openVault(world.folder)
    mkdirSync(vault.keyFile)
    expect(await vault.key()).toEqual(UNAVAILABLE)
    expect(statSync(vault.keyFile).isDirectory()).toBe(true)
  })

  it('never makes a key for a second process: none there is none had', async () => {
    const vault = await openVault(world.folder)
    expect(await vault.existingKey()).toEqual(UNAVAILABLE)
    expect(existsSync(vault.keyFile)).toBe(false)
  })

  it('tries again after a refusal, so a keychain unlocked later is enough', async () => {
    const first = await openVault(world.folder)
    const made = hexOf(await first.key())
    const vault = await openVault(world.folder)
    vault.keychain.isLocked = true
    expect(await vault.key()).toEqual(UNAVAILABLE)
    vault.keychain.isLocked = false
    expect(hexOf(await vault.key())).toBe(made)
  })
})

describe('making and keeping the key', () => {
  it('makes thirty-two random bytes on first use, wrapped by the keychain', async () => {
    const vault = await openVault(world.folder)
    const key = await vault.key()
    expect(bytesOf(key)).toHaveLength(32)
    const kept = readFileSync(vault.keyFile, 'utf8')
    expect(kept.startsWith(WRAPPED_PREFIX)).toBe(true)
    expect(kept).not.toContain('plain:')
    expect(kept).not.toContain(Buffer.from(bytesOf(key)).toString('base64'))
  })

  it.skipIf(process.platform === 'win32')('keeps the key file private to this user', async () => {
    const vault = await openVault(world.folder)
    await vault.key()
    expect(statSync(vault.keyFile).mode & 0o777).toBe(0o600)
  })

  it('makes a different key in each profile', async () => {
    const other = newFolder()
    const first = hexOf(await (await openVault(world.folder)).key())
    const second = hexOf(await (await openVault(other)).key())
    removeFolder(other)
    expect(first).not.toBe(second)
  })

  it('gives the same key every time it is asked, and to the next launch', async () => {
    const vault = await openVault(world.folder)
    const made = hexOf(await vault.key())
    expect(hexOf(await vault.key())).toBe(made)
    expect(hexOf(await vault.existingKey())).toBe(made)
    const next = await openVault(world.folder)
    expect(hexOf(await next.existingKey())).toBe(made)
    expect(hexOf(await next.key())).toBe(made)
  })

  it('makes one key when it is asked twice at once', async () => {
    const vault = await openVault(world.folder)
    const [first, second] = await Promise.all([vault.key(), vault.key()])
    expect(hexOf(first)).toBe(hexOf(second))
    expect(hexOf(await (await openVault(world.folder)).key())).toBe(hexOf(first))
  })

  it('keeps the key as it is where there is no keychain, marked plain', async () => {
    const vault = await openVault(world.folder)
    vault.keychain.isAvailable = false
    const key = await vault.key()
    const kept = readFileSync(vault.keyFile, 'utf8')
    expect(kept).toBe(`plain:${Buffer.from(bytesOf(key)).toString('base64')}`)
    const next = await openVault(world.folder)
    expect(hexOf(await next.key())).toBe(hexOf(key))
  })
})

describe('the two channels a window seals and opens through', () => {
  it.each([
    ['a number for the text', 7, 'bound'],
    ['nothing for the text', undefined, 'bound'],
    ['a record for the text', { text: 'x' }, 'bound'],
    ['nothing for what it is bound to', 'text', undefined],
    ['a number for what it is bound to', 'text', 7]
  ])('does not seal %s', async (_what, plaintext, bound) => {
    const vault = await openVault(world.folder)
    expect(await vault.seal(plaintext, bound)).toEqual(BAD_REQUEST)
    expect(existsSync(vault.keyFile)).toBe(false)
  })

  it.each([
    ['no box', null, 'bound'],
    ['a box that is text', 'box', 'bound'],
    ['a box with no nonce', { ciphertext: 'AAAA' }, 'bound'],
    ['a box with no ciphertext', { nonce: 'AAAA' }, 'bound'],
    ['a box whose nonce is a number', { nonce: 7, ciphertext: 'AAAA' }, 'bound'],
    ['a box whose ciphertext is a list', { nonce: 'AAAA', ciphertext: ['AAAA'] }, 'bound'],
    ['nothing for what it is bound to', { nonce: 'AAAA', ciphertext: 'AAAA' }, undefined],
    ['a number for what it is bound to', { nonce: 'AAAA', ciphertext: 'AAAA' }, 7]
  ])('does not open %s', async (_what, box, bound) => {
    const vault = await openVault(world.folder)
    expect(await vault.open(box, bound)).toEqual(BAD_REQUEST)
    expect(existsSync(vault.keyFile)).toBe(false)
  })

  it('answers that the key is unavailable, apart from an entry that will not open', async () => {
    const first = await openVault(world.folder)
    const box = await first.seal('text', 'bound')
    const vault = await openVault(world.folder)
    vault.keychain.isLocked = true
    expect(await vault.seal('text', 'bound')).toEqual(UNAVAILABLE)
    expect(await vault.open(box, 'bound')).toEqual(UNAVAILABLE)
    vault.keychain.isLocked = false
    expect(await vault.open(box, 'bound')).toBe('text')
  })

  it('answers null for an entry that does not open under the key', async () => {
    const vault = await openVault(world.folder)
    const box = sealedBox(await vault.seal('text', 'bound'))
    expect(await vault.open(box, 'bound-elsewhere')).toBeNull()
    expect(await vault.open({ ...box, ciphertext: box.ciphertext.slice(4) }, 'bound')).toBeNull()
    expect(await vault.open({ nonce: 'AAAA', ciphertext: 'AAAA' }, 'bound')).toBeNull()
  })

  it('seals to a box that opens through the channel and under the key itself', async () => {
    const vault = await openVault(world.folder)
    const box = sealedBox(await vault.seal('žalia žolė', 'd1|1|2|'))
    expect(await vault.open(box, 'd1|1|2|')).toBe('žalia žolė')
    const key = bytesOf(await vault.key())
    expect(openText(key, box, 'd1|1|2|')).toBe('žalia žolė')
    expect(await vault.open(sealText(key, 'from main', 'bound'), 'bound')).toBe('from main')
  })

  it('opens an empty text as an empty text, not as a failure', async () => {
    const vault = await openVault(world.folder)
    expect(await vault.open(await vault.seal('', 'bound'), 'bound')).toBe('')
  })

  it('takes no notice of anything else in the box', async () => {
    const vault = await openVault(world.folder)
    const box = sealedBox(await vault.seal('text', 'bound'))
    expect(await vault.open({ ...box, id: 'd1', key: 'x' }, 'bound')).toBe('text')
  })

  it('never answers with the key', async () => {
    const vault = await openVault(world.folder)
    const key = Buffer.from(bytesOf(await vault.key()))
    const answers = JSON.stringify([await vault.seal('text', 'bound'), await vault.open(null, 'x')])
    expect(answers).not.toContain(key.toString('base64'))
    expect(answers).not.toContain(key.toString('hex'))
  })
})
