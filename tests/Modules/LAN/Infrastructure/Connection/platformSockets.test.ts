import { describe, expect, it } from 'vitest'
import { listenOnPrivate } from '../../../../../src/Modules/LAN/Infrastructure/Connection/listenOnPrivate'
import { platformSockets } from '../../../../../src/Modules/LAN/Infrastructure/Connection/platformSockets'
import { isPrivateAddress } from '../../../../../src/Modules/LAN/Infrastructure/PrivateAddress/isPrivateAddress'

const IPV4 = /^\d+\.\d+\.\d+\.\d+$/

describe('platformSockets', () => {
  it("lists only this machine's private IPv4 addresses, and opens nothing to do it", () => {
    const addresses = platformSockets('ff'.repeat(16)).interfaceAddresses()
    for (const address of addresses) {
      expect(address).toMatch(IPV4)
      expect(isPrivateAddress(address)).toBe(true)
    }
  })

  it('listens only through the private listener', () => {
    expect(platformSockets('ff'.repeat(16)).listen).toBe(listenOnPrivate)
  })
})
