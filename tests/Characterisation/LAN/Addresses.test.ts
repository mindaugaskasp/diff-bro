import { describe, expect, it } from 'vitest'
import { isPrivateAddress, privateInterfaceAddresses, reachableAt } from './subject'

describe('a private address', () => {
  it.each([
    ['8.8.8.8'],
    ['11.0.0.1'],
    ['9.255.255.255'],
    ['172.15.255.255'],
    ['172.32.0.1'],
    ['192.167.1.1'],
    ['192.169.1.1'],
    ['169.253.1.1'],
    ['169.255.0.1'],
    ['126.255.255.255'],
    ['128.0.0.1'],
    ['0.0.0.0'],
    ['255.255.255.255'],
    ['2001:db8::1'],
    ['::'],
    ['::2'],
    ['fb00::1'],
    ['fe00::1'],
    ['fec0::1'],
    ['ff02::fb'],
    ['::ffff:8.8.8.8'],
    ['2001:db8::ffff:10.0.0.1'],
    ['::ffff:999.1.1.1']
  ])('is not %s', (address) => {
    expect(isPrivateAddress(address)).toBe(false)
  })

  it.each([
    [''],
    ['localhost'],
    ['10.0.0'],
    ['10.0.0.1.5'],
    ['999.1.1.1'],
    ['10.0.0.1 '],
    ['10.0.0.1/8'],
    [null],
    [undefined],
    [7],
    [['10.0.0.1']],
    [{ address: '10.0.0.1' }]
  ])('is not %j, which is no address', (address) => {
    expect(isPrivateAddress(address)).toBe(false)
  })

  it.each([
    ['10.0.0.1'],
    ['10.255.255.255'],
    ['172.16.0.1'],
    ['172.31.255.255'],
    ['192.168.0.1'],
    ['192.168.255.255'],
    ['169.254.10.20'],
    ['127.0.0.1'],
    ['127.255.255.255'],
    ['::1'],
    ['fc00::1'],
    ['fd12:3456::1'],
    ['fe80::1'],
    ['febf::1'],
    ['FE80::ABCD'],
    ['::ffff:10.0.0.1'],
    ['::FFFF:192.168.1.5'],
    ['fe80::1%en0'],
    ['192.168.1.5%eth0']
  ])('is %s', (address) => {
    expect(isPrivateAddress(address)).toBe(true)
  })
})

describe('the addresses sharing may bind to', () => {
  it('are the private ones of interfaces that are not the loopback', () => {
    const table = {
      lo0: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
      en0: [
        { address: '192.168.1.5', family: 'IPv4', internal: false },
        { address: 'fe80::1', family: 'IPv6', internal: false, scopeid: 4 },
        { address: '2001:db8::5', family: 'IPv6', internal: false, scopeid: 0 }
      ],
      utun0: [{ address: '8.8.4.4', family: 4, internal: false }],
      en1: [{ address: '10.0.0.7', family: 4, internal: false }]
    }
    expect(privateInterfaceAddresses(table)).toEqual([
      { address: '192.168.1.5', family: 'IPv4', name: 'en0' },
      { address: 'fe80::1', family: 'IPv6', name: 'en0', scopeid: 4 },
      { address: '10.0.0.7', family: 4, name: 'en1' }
    ])
  })

  it.each([
    ['utun3'],
    ['tun0'],
    ['tap1'],
    ['wg0'],
    ['ppp0'],
    ['ipsec0'],
    ['tailscale0'],
    ['zt7nnig26'],
    ['docker0'],
    ['br-4f2c1d'],
    ['veth12ab'],
    ['virbr0'],
    ['vmnet8'],
    ['vboxnet0'],
    ['bridge100'],
    ['vEthernet (WSL)']
  ])('leave out the tunnel or virtual interface %s', (name) => {
    const table = { [name]: [{ address: '10.8.0.2', family: 'IPv4', internal: false }] }
    expect(privateInterfaceAddresses(table)).toEqual([])
  })

  it.each([[null], [undefined], [{}], [{ en0: null }], [{ en0: undefined }], [{ en0: [] }]])(
    'are none for a table of %j',
    (table) => {
      expect(privateInterfaceAddresses(table)).toEqual([])
    }
  )
})

// A router relaying between subnets replaces a packet's source with its own address.
describe('where a peer is reached', () => {
  it('is the address it named for itself, when that is a private one', () => {
    expect(reachableAt('192.168.1.9', '192.168.1.1')).toBe('192.168.1.9')
  })

  it.each([['8.8.8.8'], [''], [undefined], [null], ['nope'], ['127.0.0.1'], ['::1']])(
    'is where its packet came from when it named %j',
    (named) => {
      expect(reachableAt(named, '192.168.1.1')).toBe('192.168.1.1')
    }
  )
})
