import { describe, expect, it } from 'vitest'
import { isOnLink } from '../../../../../src/Modules/LAN/Infrastructure/PrivateAddress/isOnLink'

const TABLE = {
  en0: [
    { address: '192.168.1.5', netmask: '255.255.255.0', family: 'IPv4', internal: false },
    { address: 'fe80::5', netmask: 'ffff:ffff:ffff:ffff::', family: 'IPv6', internal: false }
  ],
  en1: [{ address: '10.0.0.7', family: 'IPv4', internal: false }],
  en2: null
}

describe('isOnLink', () => {
  it('is true for a remote on the subnet of the address it came in on', () => {
    expect(isOnLink('192.168.1.200', '192.168.1.5', TABLE)).toBe(true)
  })

  it('is false for a remote on another subnet', () => {
    expect(isOnLink('192.168.2.200', '192.168.1.5', TABLE)).toBe(false)
  })

  it('is false when the local address, its netmask or the table is not known', () => {
    expect(isOnLink('192.168.1.200', '192.168.9.9', TABLE)).toBe(false)
    expect(isOnLink('192.168.1.200', undefined, TABLE)).toBe(false)
    expect(isOnLink('10.0.0.8', '10.0.0.7', TABLE)).toBe(false)
    expect(isOnLink('192.168.1.200', '192.168.1.5', null)).toBe(false)
  })

  it('is false for an IPv6 remote or an IPv6 local address, the listener being IPv4', () => {
    expect(isOnLink('fe80::9', '192.168.1.5', TABLE)).toBe(false)
    expect(isOnLink('192.168.1.200', 'fe80::5', TABLE)).toBe(false)
  })
})
