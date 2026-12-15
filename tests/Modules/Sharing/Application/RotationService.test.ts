import { describe, expect, it } from 'vitest'
import { isRotationValid } from '../../../../src/Modules/Sharing/Infrastructure/Rotation/isRotationValid'
import { newIdentityKeys } from '../../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys'
import { newWorld, rotationOver, storeOver } from './sharingWorld'

describe('RotationService', () => {
  it('replaces the identity, keeping the old one to open with', async () => {
    const world = newWorld()
    const store = storeOver(world)
    const rotation = rotationOver(world, store)
    const previous = await store.identity()
    const told = await rotation.rotate()
    const current = await store.identity()
    expect(told).toEqual({ fingerprint: current.pub.fingerprint, retired: 1 })
    expect(current.pub.fingerprint).not.toBe(previous.pub.fingerprint)
    expect(await rotation.openingIdentities()).toEqual([current, previous])
  })

  it('signs the record with both keys, so the old one vouches for the new', async () => {
    const world = newWorld()
    const store = storeOver(world)
    const previous = await store.identity()
    await rotationOver(world, store).rotate()
    const { pub } = await store.identity()
    expect(isRotationValid(pub.rotation, previous.pub.sign, pub)).toBe(true)
    expect(isRotationValid(pub.rotation, newIdentityKeys().pub.sign, pub)).toBe(false)
  })

  it('keeps every key rotated away from, newest first, without their records', async () => {
    const world = newWorld()
    const store = storeOver(world)
    const rotation = rotationOver(world, store)
    const first = await store.identity()
    await rotation.rotate()
    const second = await store.identity()
    expect(await rotation.rotate()).toMatchObject({ retired: 2 })
    const retired = await store.retiredKeys()
    expect(retired.map((key) => key.pub.fingerprint)).toEqual([
      second.pub.fingerprint,
      first.pub.fingerprint
    ])
    expect(Object.keys(retired[0] ?? {})).toEqual(['priv', 'pub'])
  })

  it('destroys the retired keys and says how many there were', async () => {
    const world = newWorld()
    const rotation = rotationOver(world)
    await rotation.rotate()
    expect(await rotation.destroyRetired()).toBe(1)
    expect(world.retired).toBeNull()
    expect(await rotation.destroyRetired()).toBe(0)
  })

  it('adopts an identity from a backup, retiring the one in use', async () => {
    const world = newWorld()
    const store = storeOver(world)
    const previous = await store.identity()
    const incoming = newIdentityKeys()
    await rotationOver(world, store).adopt(incoming)
    expect(await store.identity()).toEqual(incoming)
    expect(await store.retiredKeys()).toEqual([previous])
  })

  it('retires nothing when the backup holds the identity already in use', async () => {
    const world = newWorld()
    const store = storeOver(world)
    const current = await store.identity()
    await rotationOver(world, store).adopt({ ...current, pub: { ...current.pub, label: 'Ana' } })
    expect((await store.identity()).pub.label).toBe('Ana')
    expect(world.retired).toBeNull()
  })

  it('adopts over an identity that will not load, which it cannot retire', async () => {
    const world = newWorld()
    const store = storeOver(world)
    await store.identity()
    world.publicHalf = 'unreadable'
    const incoming = newIdentityKeys()
    await rotationOver(world, store).adopt(incoming)
    expect(await store.identity()).toEqual(incoming)
    expect(world.retired).toBeNull()
  })
})
