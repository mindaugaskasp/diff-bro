import { describe, expect, it } from 'vitest'
import { NOW, newWorld, trustOver, trustedPeer } from './sharingWorld'

const KEY = { sign: 'sign-key', box: 'box-key' }

describe('TrustStoreService', () => {
  it('stores a key under its trimmed name and the time it was trusted', async () => {
    const world = newWorld()
    await trustOver(world).store(KEY, 'fp-1', '  Ana  ')
    expect(world.trusted).toEqual([{ fingerprint: 'fp-1', label: 'Ana', ...KEY, addedAt: NOW }])
  })

  it('names a key by its fingerprint when it is given no name', async () => {
    const world = newWorld()
    await trustOver(world).store(KEY, 'fp-1', '   ')
    expect(world.trusted[0]).toMatchObject({ label: 'fp-1' })
  })

  it('keeps when a key was first trusted and its address when it is stored again', async () => {
    const world = newWorld()
    world.trusted = [
      { fingerprint: 'fp-1', label: 'Ana', sign: 'old', box: 'old', addedAt: 5, email: 'a@b.c' },
      { fingerprint: 'fp-2', label: 'Ben', sign: 's', box: 'b', addedAt: 6 }
    ]
    await trustOver(world).store(KEY, 'fp-1', 'Ana K')
    expect(world.trusted).toEqual([
      { fingerprint: 'fp-2', label: 'Ben', sign: 's', box: 'b', addedAt: 6 },
      { fingerprint: 'fp-1', label: 'Ana K', ...KEY, addedAt: 5, email: 'a@b.c' }
    ])
  })

  it('replaces the whole store with what it is given', async () => {
    const world = newWorld()
    world.trusted = [trustedPeer('Ana').entry]
    const restored = [trustedPeer('Ben').entry]
    await trustOver(world).replace(restored)
    expect(await trustOver(world).trustedKeys()).toEqual(restored)
  })

  it('removes a key, and refuses one it does not hold', async () => {
    const world = newWorld()
    const { entry } = trustedPeer('Ana')
    world.trusted = [entry]
    const trust = trustOver(world)
    expect(await trust.remove('nobody')).toEqual({ ok: false, error: 'unknown-recipient' })
    expect(world.trusted).toEqual([entry])
    expect(await trust.remove(entry['fingerprint'])).toEqual({ ok: true, value: null })
    expect(world.trusted).toEqual([])
  })

  it.each([
    ['', 'name-empty'],
    ['x'.repeat(41), 'name-too-long'],
    ['ana', 'name-taken']
  ])('refuses the name %j as %s', async (label, refusal) => {
    const world = newWorld()
    world.trusted = [{ fingerprint: 'fp-1', label: 'Ana', sign: 's', box: 'b' }]
    expect(await trustOver(world).checkedName('fp-2', label)).toEqual({ ok: false, error: refusal })
  })

  it('lets a key keep its own name, tidied', async () => {
    const world = newWorld()
    world.trusted = [{ fingerprint: 'fp-1', label: 'Ana', sign: 's', box: 'b' }]
    expect(await trustOver(world).checkedName('fp-1', '  Ana  ')).toEqual({
      ok: true,
      value: 'Ana'
    })
  })

  it('renames a key in place, and refuses an unknown key or a taken name', async () => {
    const world = newWorld()
    world.trusted = [
      { fingerprint: 'fp-1', label: 'Ana', sign: 's', box: 'b', addedAt: 1 },
      { fingerprint: 'fp-2', label: 'Ben', sign: 's', box: 'b', addedAt: 2 }
    ]
    const trust = trustOver(world)
    expect(await trust.rename('nobody', 'Cy')).toEqual({ ok: false, error: 'unknown' })
    expect(await trust.rename('fp-1', 'Ben')).toEqual({ ok: false, error: 'name-taken' })
    expect(await trust.rename('fp-1', ' Cy ')).toEqual({
      ok: true,
      value: { label: 'Cy', fingerprint: 'fp-1' }
    })
    expect(world.trusted.map((key) => key['label'])).toEqual(['Cy', 'Ben'])
    expect(world.trusted[0]).toMatchObject({ addedAt: 1, sign: 's' })
  })

  it('shows a window names, fingerprints and addresses, never key material', async () => {
    const world = newWorld()
    world.trusted = [
      { fingerprint: 'fp-1', label: 'Ana', sign: 's', box: 'b', email: 'a@b.c' },
      { fingerprint: 'fp-2', label: 'Ben', sign: 's', box: 'b', email: 7 }
    ]
    expect(await trustOver(world).rows()).toEqual([
      { fingerprint: 'fp-1', label: 'Ana', email: 'a@b.c' },
      { fingerprint: 'fp-2', label: 'Ben', email: null }
    ])
  })
})
