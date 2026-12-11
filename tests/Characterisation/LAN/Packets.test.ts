import { describe, expect, it } from 'vitest'
import {
  announcementsFrom,
  decodePacket,
  encodeAnnouncement,
  encodeQuery,
  isServiceQuestion
} from './subject'

const ANA = 'ab'.repeat(16)
const PTR = 12
const TXT = 16
const SRV = 33
const FLUSH = 0x80_00
const HEADER_BYTES = 12

const u16 = (number: number): Buffer => Buffer.from([number >> 8, number & 0xff])
const u32 = (number: number): Buffer => Buffer.concat([u16(number >>> 16), u16(number & 0xff_ff)])
const label = (text: string): Buffer =>
  Buffer.concat([Buffer.from([text.length]), Buffer.from(text)])
const dnsName = (dotted: string): Buffer =>
  Buffer.concat([...dotted.split('.').map(label), Buffer.from([0])])
const pointerTo = (offset: number): Buffer => Buffer.from([0xc0 | (offset >> 8), offset & 0xff])
const txt = (...entries: string[]): Buffer => Buffer.concat(entries.map(label))

interface Counts {
  readonly questions?: number
  readonly answers?: number
  readonly authorities?: number
  readonly additionals?: number
}

function header(flags: number, counts: Counts): Buffer {
  const { questions = 0, answers = 0, authorities = 0, additionals = 0 } = counts
  return Buffer.concat([0, flags, questions, answers, authorities, additionals].map(u16))
}

function record(...[name, type, bytes, lifetime = 120]: [Buffer, number, Buffer, number?]): Buffer {
  return Buffer.concat([name, u16(type), u16(1), u32(lifetime), u16(bytes.length), bytes])
}

const SERVICE_NAME = dnsName('_diffbro._tcp.local')
const FIELDS = ['v=2', `fp=${ANA}`, 'name=Ana', 'port=4000']
const PEER = { fp: ANA, name: 'Ana', port: 4000, version: 2, ttl: 120 }
const RESPONSE = 0x84_00
const peersIn = (bytes: Buffer): unknown[] => announcementsFrom(decodePacket(bytes))

const chain = (hops: number): Buffer => {
  const links = Array.from({ length: hops }, (_unused, index) =>
    pointerTo(HEADER_BYTES + (index + 1) * 2)
  )
  const question = Buffer.concat([...links, dnsName('_diffbro._tcp.local'), u16(PTR), u16(1)])
  return Buffer.concat([header(0, { questions: 1 }), question])
}

const questionNamed = (...lengths: number[]): Buffer =>
  Buffer.concat([
    header(0, { questions: 1 }),
    dnsName(lengths.map((length) => 'a'.repeat(length)).join('.')),
    u16(PTR),
    u16(1)
  ])

const told = (...fields: string[]): unknown[] =>
  peersIn(
    Buffer.concat([
      header(RESPONSE, { answers: 1 }),
      record(dnsName(`${ANA}._diffbro._tcp.local`), TXT, txt(...fields))
    ])
  )

describe('what this computer sends, byte for byte', () => {
  it('asks one question: who offers the service', () => {
    expect(encodeQuery()).toEqual(
      Buffer.concat([header(0, { questions: 1 }), SERVICE_NAME, u16(PTR), u16(1)])
    )
  })

  // The two records about this one peer replace what a listener cached; the shared one does not.
  it('announces a pointer, its details and where it listens', () => {
    const instance = dnsName(`${ANA}._diffbro._tcp.local`)
    const where = Buffer.concat([u16(0), u16(0), u16(4000), dnsName(`${ANA}.local`)])
    const details = txt(...FIELDS, 'addr=192.168.1.5')
    const flushedRecord = (type: number, bytes: Buffer): Buffer =>
      Buffer.concat([instance, u16(type), u16(1 | FLUSH), u32(30), u16(bytes.length), bytes])
    expect(
      encodeAnnouncement({ fp: ANA, name: 'Ana', port: 4000, ttl: 30, addr: '192.168.1.5' })
    ).toEqual(
      Buffer.concat([
        header(RESPONSE, { answers: 3 }),
        record(SERVICE_NAME, PTR, instance, 30),
        flushedRecord(TXT, details),
        flushedRecord(SRV, where)
      ])
    )
  })

  it.each([['256.1.1.1'], ['1.2.3.4.5'], ['1.2.3'], ['a.b.c.d'], ['1.2.3.4x'], ['300.1.1.1']])(
    'leaves out an interface address of %s',
    (addr) => {
      const bytes = encodeAnnouncement({ fp: ANA, name: 'Ana', port: 4000, addr })
      expect(bytes.includes('addr=')).toBe(false)
    }
  )

  it.each([['0.0.0.0'], ['255.255.255.255'], ['249.199.99.9'], ['10.0.0.7']])(
    'names an interface address of %s',
    (addr) => {
      const bytes = encodeAnnouncement({ fp: ANA, name: 'Ana', port: 4000, addr })
      expect(bytes.includes(`addr=${addr}`)).toBe(true)
    }
  )
})

// Other responders shorten a repeated name to a pointer back into the packet.
describe('a packet with shortened names', () => {
  const instanceAt = HEADER_BYTES + SERVICE_NAME.length + 10
  const shortenedPacket = (...details: Buffer[]): Buffer =>
    Buffer.concat([
      header(RESPONSE, { answers: 1 + details.length }),
      record(SERVICE_NAME, PTR, Buffer.concat([label(ANA), pointerTo(HEADER_BYTES)])),
      ...details
    ])

  it('is read through its pointers, record after record', () => {
    const details = record(pointerTo(instanceAt), TXT, txt(...FIELDS))
    expect(peersIn(shortenedPacket(details))).toEqual([PEER])
    expect(peersIn(shortenedPacket(details, details))).toEqual([PEER, PEER])
  })

  it('is read when a name is part labels, part pointer', () => {
    const details = record(
      Buffer.concat([label(ANA), pointerTo(HEADER_BYTES)]),
      TXT,
      txt(...FIELDS)
    )
    expect(peersIn(shortenedPacket(details))).toEqual([PEER])
  })

  it('is nothing when a pointer is cut off, or points past the end', () => {
    const cut = Buffer.concat([header(RESPONSE, { answers: 1 }), Buffer.from([0xc0])])
    expect(decodePacket(cut)).toBeNull()
    const past = Buffer.concat([
      header(RESPONSE, { answers: 1 }),
      record(pointerTo(4000), TXT, txt(...FIELDS))
    ])
    expect(decodePacket(past)).toBeNull()
  })

  it('follows sixteen pointers in a row, and no more', () => {
    expect(decodePacket(chain(1))).not.toBeNull()
    expect(decodePacket(chain(16))).not.toBeNull()
    expect(decodePacket(chain(17))).toBeNull()
  })
})

describe('the shape of a packet', () => {
  const bare = record(Buffer.from([0]), TXT, Buffer.alloc(0))
  const withRecords = (count: number): Buffer =>
    Buffer.concat([
      header(RESPONSE, { answers: count }),
      ...Array.from({ length: count }, () => bare)
    ])

  it('may hold sixty-four entries, and not one more', () => {
    expect(decodePacket(withRecords(64))).not.toBeNull()
    expect(decodePacket(withRecords(65))).toBeNull()
    const spread = Buffer.concat([
      header(RESPONSE, { answers: 20, authorities: 22, additionals: 22 }),
      ...Array.from({ length: 64 }, () => bare)
    ])
    expect(decodePacket(spread)).not.toBeNull()
  })

  it('may be nine thousand bytes, and not one more', () => {
    const announced = encodeAnnouncement({ fp: ANA, name: 'Ana', port: 4000 })
    const paddedTo = (length: number): Buffer =>
      Buffer.concat([announced, Buffer.alloc(length - announced.length)])
    expect(peersIn(paddedTo(9000))).toEqual([PEER])
    expect(decodePacket(paddedTo(9001))).toBeNull()
  })

  it('is read in every section a record can sit in', () => {
    const instance = dnsName(`${ANA}._diffbro._tcp.local`)
    const details = record(instance, TXT, txt(...FIELDS))
    for (const counts of [{ answers: 1 }, { authorities: 1 }, { additionals: 1 }]) {
      expect(peersIn(Buffer.concat([header(RESPONSE, counts), details]))).toEqual([PEER])
    }
    const afterQuestion = Buffer.concat([
      header(RESPONSE, { questions: 1, additionals: 1 }),
      SERVICE_NAME,
      u16(PTR),
      u16(1),
      details
    ])
    expect(peersIn(afterQuestion)).toEqual([PEER])
  })

  it('may carry a name of 255 bytes with labels of 63, and nothing longer', () => {
    expect(decodePacket(questionNamed(63, 63, 63, 62))).not.toBeNull()
    expect(decodePacket(questionNamed(63, 63, 63, 63))).toBeNull()
  })

  it('is nothing when a question or a record stops short of its fixed fields', () => {
    const question = Buffer.concat([header(0, { questions: 1 }), SERVICE_NAME, u16(PTR)])
    expect(decodePacket(question)).toBeNull()
    expect(decodePacket(Buffer.concat([question, u16(1)]))).not.toBeNull()
    const whole = Buffer.concat([header(RESPONSE, { answers: 1 }), bare])
    expect(decodePacket(whole)).not.toBeNull()
    expect(decodePacket(whole.subarray(0, -1))).toBeNull()
    const overlong = Buffer.from(whole)
    overlong.writeUInt16BE(1, overlong.length - 2)
    expect(decodePacket(overlong)).toBeNull()
  })
})

describe('reading what was asked and told', () => {
  it('finds the service among several questions', () => {
    const other = Buffer.concat([dnsName('_other._tcp.local'), u16(PTR), u16(1)])
    const ours = Buffer.concat([SERVICE_NAME, u16(PTR), u16(1)])
    const both = Buffer.concat([header(0, { questions: 2 }), other, ours])
    expect(isServiceQuestion(decodePacket(both))).toBe(true)
    const onlyOther = Buffer.concat([header(0, { questions: 1 }), other])
    expect(isServiceQuestion(decodePacket(onlyOther))).toBe(false)
  })

  it('does not take a question dressed as an answer', () => {
    const dressed = Buffer.concat([
      header(RESPONSE, { questions: 1 }),
      SERVICE_NAME,
      u16(PTR),
      u16(1)
    ])
    expect(isServiceQuestion(decodePacket(dressed))).toBe(false)
  })

  it('reads details in any order, skipping what is not a field', () => {
    expect(told('port=4000', 'junk', '=4', 'name=Ana', `fp=${ANA}`, 'v=2', 'more=x=y')).toEqual([
      PEER
    ])
    expect(told(...FIELDS, 'name=Ana=Maria')).toEqual([{ ...PEER, name: 'Ana=Maria' }])
  })

  it('reads only records of details, under this service', () => {
    const instance = dnsName(`${ANA}._diffbro._tcp.local`)
    const wrongKind = Buffer.concat([
      header(RESPONSE, { answers: 1 }),
      record(instance, SRV, txt(...FIELDS))
    ])
    expect(peersIn(wrongKind)).toEqual([])
    const elsewhere = Buffer.concat([
      header(RESPONSE, { answers: 1 }),
      record(dnsName(`${ANA}._other._tcp.local`), TXT, txt(...FIELDS))
    ])
    expect(peersIn(elsewhere)).toEqual([])
  })

  it.each([
    ['addr=292.168.1.5'],
    ['addr=256.168.1.5'],
    ['addr=192.168.1.5.'],
    ['addr=192.268.1.5'],
    ['addr=192.168.1'],
    ['addr=x92.168.1.5']
  ])('drops a named address of %s, and keeps the peer', (field) => {
    expect(told(...FIELDS, field)).toEqual([PEER])
  })

  it.each([['addr=249.168.1.5'], ['addr=199.168.1.5'], ['addr=9.9.9.9'], ['addr=192.249.250.255']])(
    'keeps a named address of %s',
    (field) => {
      expect(told(...FIELDS, field)).toEqual([{ ...PEER, addr: field.slice(5) }])
    }
  )

  it('needs every detail, and a fingerprint that is exactly one', () => {
    expect(told('v=2', `fp=${ANA}`, 'port=4000')).toEqual([])
    expect(told('v=2', 'name=Ana', 'port=4000')).toEqual([])
    expect(told(`fp=${ANA}`, 'name=Ana', 'port=4000')).toEqual([])
    expect(told('v=2', `fp=${ANA}`, 'name=Ana')).toEqual([])
    expect(told('v=2', `fp=${ANA}`, 'name=', 'port=4000')).toEqual([{ ...PEER, name: '' }])
  })

  it('carries the lifetime of the record, not one of its own', () => {
    const bytes = Buffer.concat([
      header(RESPONSE, { answers: 1 }),
      record(dnsName(`${ANA}._diffbro._tcp.local`), TXT, txt(...FIELDS), 4500)
    ])
    expect(peersIn(bytes)).toEqual([{ ...PEER, ttl: 4500 }])
  })
})
