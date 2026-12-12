import { describe, expect, it } from 'vitest'
import { TrustedSendersService } from '../../../../src/Modules/LAN/Application/TrustedSendersService'
import { ANA, BEN, newKeys, newWorld, sharingOver } from '../fakes'

describe('TrustedSendersService', () => {
  it('trusts no one until it has looked, and then who the trust store holds', async () => {
    const world = newWorld([{ fingerprint: ANA, label: 'Ana' }])
    const senders = new TrustedSendersService(sharingOver(world, newKeys()))
    expect(senders.isTrusted(ANA)).toBe(false)
    await senders.refresh()
    expect(senders.isTrusted(ANA)).toBe(true)
    expect(senders.isTrusted(BEN)).toBe(false)
    expect(senders.isTrusted(undefined)).toBe(false)
    world.trusted = []
    await senders.refresh()
    expect(senders.isTrusted(ANA)).toBe(false)
  })
})
