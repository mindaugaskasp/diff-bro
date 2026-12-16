import { afterEach, describe, expect, it, vi } from 'vitest'
import { type Peer, failedDiscovery, openDiscovery } from './discoverySubject'
import {
  announcementsFrom,
  isServiceQuestion,
  decodePacket,
  encodeAnnouncement,
  encodeQuery
} from './subject'

const SELF = 'ab'.repeat(16)
const OTHER = 'cd'.repeat(16)
const ADDRESSES = ['192.168.1.5', '10.0.0.7']
const GROUP = '224.0.0.251'

const own = (address: string): Buffer =>
  encodeAnnouncement({ fp: SELF, name: 'Me', port: 4000, addr: address })
const theirs = (changes: object = {}): Buffer =>
  encodeAnnouncement({ fp: OTHER, name: 'Ana', port: 5000, ...changes })

async function openedWire(
  announcement: (address: string) => Buffer | null = own
): Promise<Awaited<ReturnType<typeof openDiscovery>> & { peers: Peer[] }> {
  const peers: Peer[] = []
  const found = await openDiscovery({
    addresses: ADDRESSES,
    announcement,
    onPeer: (peer) => peers.push(peer)
  })
  return { ...found, peers }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('the multicast socket', () => {
  // TTL 1 keeps every packet on the local link.
  it('listens on 5353, joins the group on each private interface, and sends one hop', async () => {
    const { wire } = await openedWire()
    expect(wire.used.options).toEqual({ type: 'udp4', reuseAddr: true })
    expect(wire.used.boundPort).toBe(5353)
    expect(wire.used.multicastTtl).toBe(1)
    expect(wire.used.isLoopedBack).toBe(true)
    expect(wire.memberships).toEqual([
      [GROUP, '192.168.1.5'],
      [GROUP, '10.0.0.7']
    ])
  })

  it('goes on with the interfaces that let it join', async () => {
    const peers: Peer[] = []
    const pending = openDiscovery({
      addresses: ['192.168.1.5', '10.0.0.7'],
      announcement: own,
      onPeer: (peer) => peers.push(peer)
    })
    const { wire, discovery } = await pending
    wire.broken.add('10.0.0.7')
    await discovery.query()
    expect(wire.sent.map((sent) => sent.via)).toEqual(['192.168.1.5'])
  })

  it('fails to open when the port cannot be bound', async () => {
    const fault = await failedDiscovery({
      addresses: ADDRESSES,
      announcement: own,
      onPeer: () => undefined
    })
    expect(fault).toBeInstanceOf(Error)
  })
})

describe('what it sends', () => {
  it('asks who is there on every interface', async () => {
    const { wire, discovery } = await openedWire()
    await discovery.query()
    expect(wire.sent).toEqual(
      ADDRESSES.map((via) => ({ via, port: 5353, group: GROUP, bytes: encodeQuery() }))
    )
  })

  // A router relaying between subnets rewrites the source, so each packet names its own interface.
  it('announces on every interface, each packet naming that interface', async () => {
    const { wire, discovery } = await openedWire()
    await discovery.announce()
    expect(wire.sent.map((sent) => [sent.via, sent.group, sent.port])).toEqual([
      ['192.168.1.5', GROUP, 5353],
      ['10.0.0.7', GROUP, 5353]
    ])
    expect(wire.sent.map((sent) => announcementsFrom(decodePacket(sent.bytes))[0]?.addr)).toEqual(
      ADDRESSES
    )
  })

  it('sends nothing for an interface with nothing to say', async () => {
    const { wire, discovery } = await openedWire((address) =>
      address === '10.0.0.7' ? null : own(address)
    )
    await discovery.announce()
    expect(wire.sent.map((sent) => sent.via)).toEqual(['192.168.1.5'])
    await discovery.sendEach(() => null)
    expect(wire.sent).toHaveLength(1)
  })

  it('sends what it is handed, built per interface', async () => {
    const { wire, discovery } = await openedWire()
    await discovery.sendEach((address) => Buffer.from(address))
    expect(wire.sent.map((sent) => [sent.via, sent.bytes.toString()])).toEqual([
      ['192.168.1.5', '192.168.1.5'],
      ['10.0.0.7', '10.0.0.7']
    ])
  })
})

describe('what it hears', () => {
  it('drops a packet from an address that is not private, unread', async () => {
    vi.useFakeTimers()
    const { wire, peers } = await openedWire()
    wire.receive(theirs(), '8.8.8.8')
    wire.receive(encodeQuery(), '8.8.8.8')
    vi.advanceTimersByTime(1000)
    expect(peers).toEqual([])
    expect(wire.sent).toEqual([])
  })

  it('drops a packet from the loopback: another program on this machine is no peer', async () => {
    const { wire, peers } = await openedWire()
    wire.receive(theirs(), '127.0.0.1')
    wire.receive(theirs(), '::1')
    expect(peers).toEqual([])
  })

  it('ignores bytes that are no packet', async () => {
    const { wire, peers } = await openedWire()
    wire.receive(Buffer.from('nope'), '192.168.1.9')
    wire.receive(Buffer.alloc(12), '192.168.1.9')
    expect(peers).toEqual([])
    expect(wire.sent).toEqual([])
  })

  it('tells of a peer, reached where its packet came from', async () => {
    const { wire, peers } = await openedWire()
    wire.receive(theirs(), '192.168.1.9')
    expect(peers).toEqual([
      {
        fp: OTHER,
        name: 'Ana',
        port: 5000,
        version: 2,
        ttl: 120,
        address: '192.168.1.9',
        source: '192.168.1.9'
      }
    ])
  })

  it('reaches a relayed peer at the private address it named, and no other', async () => {
    const { wire, peers } = await openedWire()
    wire.receive(theirs({ addr: '10.0.0.9' }), '192.168.1.1')
    wire.receive(theirs({ addr: '8.8.8.8' }), '192.168.1.1')
    expect(peers.map((peer) => [peer.address, peer.source])).toEqual([
      ['10.0.0.9', '192.168.1.1'],
      ['192.168.1.1', '192.168.1.1']
    ])
  })

  // Dropping the rest would hide this peer for a minute; answering each would amplify.
  it('answers a flood of questions once per quarter second', async () => {
    vi.useFakeTimers()
    const { wire } = await openedWire()
    for (let index = 0; index < 50; index += 1) wire.receive(encodeQuery(), '192.168.1.9')
    expect(wire.sent).toEqual([])
    vi.advanceTimersByTime(249)
    expect(wire.sent).toEqual([])
    vi.advanceTimersByTime(1)
    expect(wire.sent).toHaveLength(ADDRESSES.length)
    expect(wire.sent.every((sent) => !isServiceQuestion(decodePacket(sent.bytes)))).toBe(true)
    wire.receive(encodeQuery(), '192.168.1.9')
    vi.advanceTimersByTime(250)
    expect(wire.sent).toHaveLength(ADDRESSES.length * 2)
  })
})

describe('closing it', () => {
  it('answers nothing more', async () => {
    vi.useFakeTimers()
    const { wire, discovery } = await openedWire()
    wire.receive(encodeQuery(), '192.168.1.9')
    await discovery.close()
    vi.advanceTimersByTime(1000)
    expect(wire.sent).toEqual([])
    expect(wire.used.closes).toBe(1)
  })

  // An error has already closed it, and closing a closed socket throws.
  it('does not throw after an error closed it first', async () => {
    const { wire, discovery } = await openedWire()
    wire.fail(new Error('ENETDOWN'))
    expect(wire.used.closes).toBe(1)
    await expect(discovery.close()).resolves.toBeUndefined()
  })
})
