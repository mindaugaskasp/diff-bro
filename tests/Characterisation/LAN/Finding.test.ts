import { describe, expect, it } from 'vitest'
import {
  ANNOUNCE_TTL,
  SERVICE,
  announcementsFrom,
  isServiceQuestion,
  cleanPeerName,
  decodePacket,
  encodeAnnouncement,
  encodeQuery
} from './subject'

const ANA = 'ab'.repeat(16)
const OTHER = 'cd'.repeat(16)
const announcementBytes = (changes: object = {}): Buffer =>
  encodeAnnouncement({ fp: ANA, name: 'Ana', port: 4000, ...changes })
const peersIn = (bytes: Buffer): unknown[] => announcementsFrom(decodePacket(bytes))

// Rewrites one run of bytes of the same length, as a hostile sender would.
function rewritten(bytes: Buffer, from: string, into: string): Buffer {
  const offset = bytes.indexOf(from)
  if (offset === -1 || from.length !== into.length) throw new Error(`cannot rewrite ${from}`)
  const copy = Buffer.from(bytes)
  copy.write(into, offset)
  return copy
}

describe('a packet that is not one', () => {
  it.each([[null], [undefined], ['text'], [[1, 2, 3]], [new Uint8Array(20)]])(
    'is nothing when it is %j',
    (bytes) => {
      expect(decodePacket(bytes)).toBeNull()
    }
  )

  it('is nothing when it is shorter than a header or longer than a datagram', () => {
    expect(decodePacket(Buffer.alloc(11))).toBeNull()
    expect(decodePacket(Buffer.alloc(12))).not.toBeNull()
    expect(decodePacket(Buffer.alloc(9001))).toBeNull()
    expect(decodePacket(Buffer.concat([announcementBytes(), Buffer.alloc(9000)]))).toBeNull()
  })

  it('is nothing when it claims more entries than any real one holds', () => {
    const packet = Buffer.alloc(12)
    packet.writeUInt16BE(65, 6)
    expect(decodePacket(packet)).toBeNull()
    packet.writeUInt16BE(33, 4)
    packet.writeUInt16BE(32, 6)
    expect(decodePacket(packet)).toBeNull()
  })

  it('is nothing when it is cut short', () => {
    const whole = announcementBytes()
    for (const length of [13, 40, whole.length - 30, whole.length - 1]) {
      expect(decodePacket(whole.subarray(0, length))).toBeNull()
    }
  })

  // A name may point back into the packet; one that points at itself would never end.
  it('is nothing when a name points at itself, or runs past 255 bytes', () => {
    const loop = Buffer.concat([Buffer.alloc(12), Buffer.from([0xc0, 0x0c, 0, 12, 0, 1])])
    loop.writeUInt16BE(1, 4)
    expect(decodePacket(loop)).toBeNull()
    const label = Buffer.concat([Buffer.from([63]), Buffer.alloc(63, 0x61)])
    const long = Buffer.concat([
      Buffer.alloc(12),
      label,
      label,
      label,
      label,
      label,
      Buffer.from([0, 0, 12, 0, 1])
    ])
    long.writeUInt16BE(1, 4)
    expect(decodePacket(long)).toBeNull()
    const label64 = Buffer.concat([Buffer.alloc(12), Buffer.from([64]), Buffer.alloc(70, 0x61)])
    label64.writeUInt16BE(1, 4)
    expect(decodePacket(label64)).toBeNull()
  })
})

describe('a question', () => {
  it('asks for the service, and an announcement does not', () => {
    expect(isServiceQuestion(decodePacket(encodeQuery()))).toBe(true)
    expect(isServiceQuestion(decodePacket(announcementBytes()))).toBe(false)
    expect(isServiceQuestion(null)).toBe(false)
    expect(SERVICE).toBe('_diffbro._tcp.local')
  })

  it('is not for this service when it asks for another, or for another kind of record', () => {
    expect(isServiceQuestion(decodePacket(rewritten(encodeQuery(), '_diffbro', '_other__')))).toBe(
      false
    )
    const other = Buffer.from(encodeQuery())
    other.writeUInt16BE(16, other.length - 4)
    expect(isServiceQuestion(decodePacket(other))).toBe(false)
    expect(isServiceQuestion(decodePacket(rewritten(encodeQuery(), '_diffbro', '_DiffBro')))).toBe(
      true
    )
  })

  it('announces no one', () => {
    expect(peersIn(encodeQuery())).toEqual([])
    expect(announcementsFrom(null)).toEqual([])
  })
})

describe('an announcement', () => {
  it('names a peer by its fingerprint, name, port and version, for two minutes', () => {
    expect(peersIn(announcementBytes())).toEqual([
      { fp: ANA, name: 'Ana', port: 4000, version: 2, ttl: 120 }
    ])
    expect(ANNOUNCE_TTL).toBe(120)
  })

  it('carries the interface address of the sender when it is IPv4', () => {
    expect(peersIn(announcementBytes({ addr: '192.168.1.5' }))).toEqual([
      { fp: ANA, name: 'Ana', port: 4000, version: 2, ttl: 120, addr: '192.168.1.5' }
    ])
    for (const addr of ['fe80::1', '999.1.1.1', '1.2.3', '']) {
      expect(peersIn(announcementBytes({ addr }))).toEqual([
        { fp: ANA, name: 'Ana', port: 4000, version: 2, ttl: 120 }
      ])
    }
  })

  it('says goodbye with a lifetime of zero', () => {
    expect(peersIn(announcementBytes({ ttl: 0 }))).toMatchObject([{ fp: ANA, ttl: 0 }])
  })

  it('cuts a long name to 64 characters and 200 bytes, never mid-character', () => {
    const [long] = announcementsFrom(decodePacket(announcementBytes({ name: 'x'.repeat(100) })))
    expect(long?.name).toBe('x'.repeat(64))
    const [wide] = announcementsFrom(decodePacket(announcementBytes({ name: '🙂'.repeat(64) })))
    expect(wide?.name).toBe('🙂'.repeat(50))
  })

  // Direction overrides and zero-width characters can make one name read as another.
  it('reads a name without its invisible characters', () => {
    const [peer] = announcementsFrom(decodePacket(announcementBytes({ name: ' A‮na​\u0007 ' })))
    expect(peer?.name).toBe('Ana')
    expect(cleanPeerName('‮Ana Maria\u0000', 5)).toBe('Ana M')
    expect(cleanPeerName(7, 5)).toBe('7')
  })

  // Anyone can send a record; it only counts under the name of the key it carries.
  it('is ignored when it is filed under another fingerprint', () => {
    expect(peersIn(rewritten(announcementBytes(), `fp=${ANA}`, `fp=${OTHER}`))).toEqual([])
  })

  it.each([
    ['v=2', 'v=3'],
    ['v=2', 'v=0'],
    ['port=4000', 'port=0000'],
    ['port=4000', 'port=4x00'],
    ['port=4000', 'port=-400'],
    ['port=4000', 'port=40.5'],
    [`fp=${ANA}`, `fp=${ANA.toUpperCase()}`],
    ['name=Ana', 'nope=Ana']
  ])('is ignored once %s reads %s', (from, into) => {
    expect(peersIn(rewritten(announcementBytes(), from, into))).toEqual([])
  })

  it('is ignored when it is for another service', () => {
    const other = Buffer.from(announcementBytes())
    for (
      let offset = other.indexOf('_diffbro');
      offset !== -1;
      offset = other.indexOf('_diffbro', offset + 1)
    ) {
      other.write('_another', offset)
    }
    expect(peersIn(other)).toEqual([])
  })

  it('is read from a version 1 peer, and with its service name in any case', () => {
    expect(peersIn(rewritten(announcementBytes(), 'v=2', 'v=1'))).toMatchObject([
      { fp: ANA, version: 1 }
    ])
    const upper = Buffer.from(announcementBytes())
    const second = upper.indexOf('_diffbro', upper.indexOf('_diffbro') + 1)
    upper.write('_DIFFBRO', second)
    expect(peersIn(upper)).toMatchObject([{ fp: ANA }])
  })

  it('is ignored when a port is past the last one', () => {
    expect(peersIn(announcementBytes({ port: 65_535 }))).toHaveLength(1)
    expect(peersIn(announcementBytes({ port: 65_536 }))).toEqual([])
  })
})
