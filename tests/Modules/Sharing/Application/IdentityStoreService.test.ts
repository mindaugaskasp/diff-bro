import { describe, expect, it } from 'vitest'
import { IdentityUnavailableError } from '../../../../src/Modules/Sharing/Domain/Identity/IdentityUnavailableError'
import { KEY_FORMAT } from '../../../../src/Modules/Sharing/Domain/PublicKey/keyFormat'
import { newIdentityKeys } from '../../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys'
import { WRAPPED, type World, newWorld, storeOver } from './sharingWorld'

type Half = World['privateHalf'] | World['publicHalf']

const textOf = (kept: Half): string =>
  typeof kept === 'string' ? kept : Buffer.from(kept.content).toString()

describe('IdentityStoreService', () => {
  it('makes an identity once, wrapped by the keychain, and says it changed', async () => {
    const world = newWorld()
    const first = await storeOver(world).identity()
    const second = await storeOver(world).identity()
    expect(second).toEqual(first)
    expect(world.made).toBe(1)
    expect(world.changes).toBe(1)
    expect(textOf(world.privateHalf)).toBe(WRAPPED + JSON.stringify(first.priv))
    expect(JSON.parse(textOf(world.publicHalf))).toEqual(first.pub)
  })

  it('keeps the private half plain, and marked so, where there is no keychain', async () => {
    const world = { ...newWorld(), hasKeychain: false }
    const identity = await storeOver(world).identity()
    expect(textOf(world.privateHalf)).toBe(`plain:${JSON.stringify(identity.priv)}`)
    expect(await storeOver(world).identity()).toEqual(identity)
  })

  it('refuses a plain private half while the keychain works: it may be planted', async () => {
    const world = { ...newWorld(), hasKeychain: false }
    await storeOver(world).identity()
    world.hasKeychain = true
    await expect(storeOver(world).identity()).rejects.toBeInstanceOf(IdentityUnavailableError)
    expect(world.made).toBe(1)
  })

  it.each([
    ['the keychain is locked', { isLocked: true }],
    ['the private half will not read', { privateHalf: 'unreadable' as const }],
    ['the private half is gone', { privateHalf: 'absent' as const }],
    ['the public half is gone', { publicHalf: 'absent' as const }],
    ['the public half is no JSON', { publicHalf: { content: '{' } }],
    ['a half holds no keys', { publicHalf: { content: '{"sign":1}' } }]
  ])('never makes another identity when %s', async (...[, broken]) => {
    const world = newWorld()
    await storeOver(world).identity()
    Object.assign(world, broken)
    await expect(storeOver(world).identity()).rejects.toBeInstanceOf(IdentityUnavailableError)
    expect(world.made).toBe(1)
  })

  it('brings an older identity to the current format with the same keys', async () => {
    const world = newWorld()
    const made = await storeOver(world).identity()
    const older = { ...made.pub, format: 'diffbro-key/1', fingerprint: 'short', label: 'Ana' }
    world.publicHalf = { content: JSON.stringify(older) }
    const upgraded = await storeOver(world).identity()
    expect(upgraded.pub).toEqual({ ...made.pub, format: KEY_FORMAT, label: 'Ana' })
    expect(JSON.parse(textOf(world.publicHalf))).toEqual(upgraded.pub)
    expect(world.changes).toBe(2)
  })

  it('takes its public keys from the private ones, whatever identity.pub was edited to say', async () => {
    const world = newWorld()
    const made = await storeOver(world).identity()
    const stranger = newIdentityKeys().pub
    const planted = { ...made.pub, sign: stranger.sign, box: stranger.box, label: 'Ana' }
    world.publicHalf = { content: JSON.stringify(planted) }
    const loaded = await storeOver(world).identity()
    expect(loaded.pub).toEqual({ ...made.pub, label: 'Ana' })
    expect(JSON.parse(textOf(world.publicHalf))).toEqual(loaded.pub)
  })

  it('says a private half holding keys that will not parse is unavailable', async () => {
    const world = newWorld()
    const made = await storeOver(world).identity()
    world.privateHalf = { content: Buffer.from(WRAPPED + JSON.stringify({ sign: 'x', box: 'y' })) }
    world.publicHalf = { content: JSON.stringify(made.pub) }
    await expect(storeOver(world).identity()).rejects.toBeInstanceOf(IdentityUnavailableError)
  })

  it('reads back the retired keys it kept, and none before', async () => {
    const world = newWorld()
    const store = storeOver(world)
    expect(await store.retiredKeys()).toEqual([])
    const identity = await store.identity()
    await store.keepRetired([identity])
    expect(Buffer.from(world.retired ?? []).toString()).toContain(WRAPPED)
    expect(await store.retiredKeys()).toEqual([identity])
  })

  it.each([
    ['is no list', '{"priv":{}}'],
    ['is no JSON', '['],
    ['holds entries with no keys', '[{"priv":{},"pub":{}},7]']
  ])('has no retired keys when the file %s', async (...[, kept]) => {
    const world = newWorld()
    world.retired = Buffer.from(WRAPPED + kept)
    expect(await storeOver(world).retiredKeys()).toEqual([])
  })

  it('has no retired keys while the keychain is locked or the file is plain', async () => {
    const world = newWorld()
    const store = storeOver(world)
    await store.keepRetired([await store.identity()])
    world.isLocked = true
    expect(await store.retiredKeys()).toEqual([])
    Object.assign(world, { isLocked: false, retired: Buffer.from('plain:[{"priv":{"box":"b"}}]') })
    expect(await store.retiredKeys()).toEqual([])
  })
})
