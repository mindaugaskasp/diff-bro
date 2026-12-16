import { describe, expect, it } from 'vitest'
import { remoteBlockOf } from '../../../../../src/Modules/LAN/Domain/Throttle/remoteBlockOf'

describe('remoteBlockOf', () => {
  it('is an IPv4 address itself, mapped or not', () => {
    expect(remoteBlockOf('10.0.0.9')).toBe('10.0.0.9')
    expect(remoteBlockOf('::FFFF:10.0.0.9')).toBe('10.0.0.9')
  })

  it.each([
    ['fe80::1%en0', 'fe80:0:0:0'],
    ['FE80:0000:0000:0000:1:2:3:4', 'fe80:0:0:0'],
    ['fd12:3456:789a:1::', 'fd12:3456:789a:1'],
    ['::2', '0:0:0:0']
  ])('is the /64 of %s', (remote, block) => {
    expect(remoteBlockOf(remote)).toBe(block)
  })
})
