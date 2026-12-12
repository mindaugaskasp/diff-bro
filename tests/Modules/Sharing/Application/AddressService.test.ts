import { describe, expect, it } from 'vitest'
import { addressesOver, newWorld } from './sharingWorld'

const ANA = { fingerprint: 'fp-1', label: 'Ana', sign: 's', box: 'b' }
const BEN = { fingerprint: 'fp-2', label: 'Ben', sign: 's', box: 'b', email: 'ben@x.io' }

describe('AddressService', () => {
  it('keeps a tidied address on a trusted key', async () => {
    const world = newWorld()
    world.trusted = [ANA, BEN]
    const told = await addressesOver(world).keepEmail('fp-1', '  ana@x.io ')
    expect(told).toEqual({ ok: true, value: { fingerprint: 'fp-1', email: 'ana@x.io' } })
    expect(world.trusted).toEqual([{ ...ANA, email: 'ana@x.io' }, BEN])
  })

  it('clears the address when it is given none', async () => {
    const world = newWorld()
    world.trusted = [BEN]
    const told = await addressesOver(world).keepEmail('fp-2', '  ')
    expect(told).toEqual({ ok: true, value: { fingerprint: 'fp-2', email: null } })
    expect(world.trusted).toEqual([{ fingerprint: 'fp-2', label: 'Ben', sign: 's', box: 'b' }])
  })

  it('refuses an unknown key, and an address that is not one, writing nothing', async () => {
    const world = newWorld()
    world.trusted = [ANA]
    const service = addressesOver(world)
    expect(await service.keepEmail('nobody', 'a@x.io')).toEqual({ ok: false, error: 'unknown' })
    expect(await service.keepEmail('fp-1', 'not one')).toEqual({ ok: false, error: 'bad-email' })
    expect(world.trusted).toEqual([ANA])
  })

  it('answers addresses in the order asked, each key once', async () => {
    const world = newWorld()
    world.trusted = [{ ...ANA, email: 'ana@x.io' }, BEN]
    expect(await addressesOver(world).addressesFor(['fp-2', 'fp-1', 'fp-2'])).toEqual({
      ok: true,
      to: [
        { label: 'Ben', email: 'ben@x.io' },
        { label: 'Ana', email: 'ana@x.io' }
      ]
    })
    expect(await addressesOver(world).addressesFor('fp-2')).toMatchObject({ ok: true })
  })

  it.each([[[]], [['fp-2', 'nobody']], ['nobody']])(
    'reaches no one for %j: every key must be trusted',
    async (fingerprints) => {
      const world = newWorld()
      world.trusted = [BEN]
      expect(await addressesOver(world).addressesFor(fingerprints)).toEqual({
        error: 'unknown-recipient'
      })
    }
  )

  it('names who has no address', async () => {
    const world = newWorld()
    world.trusted = [ANA, BEN]
    expect(await addressesOver(world).addressesFor(['fp-2', 'fp-1'])).toEqual({
      error: 'no-address',
      who: ['Ana']
    })
  })
})
