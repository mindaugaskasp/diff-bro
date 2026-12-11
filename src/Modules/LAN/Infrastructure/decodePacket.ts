import { dnsNameAt } from './dnsNameAt'

export interface DnsRecord {
  readonly name: string
  readonly type: number
  readonly ttl: number
  // Where its bytes sit in the packet.
  readonly start: number
  readonly length: number
  readonly packet: Buffer
}

export interface Packet {
  readonly isResponse: boolean
  readonly questions: readonly { readonly name: string; readonly type: number }[]
  readonly records: readonly DnsRecord[]
}

const HEADER_BYTES = 12
const MAX_PACKET_BYTES = 9000
const MAX_ENTRIES = 64
const RESPONSE_FLAG = 0x80_00
const QUESTION_TAIL = 4
const RECORD_HEAD = 10

const sum = (numbers: readonly number[]): number =>
  numbers.reduce((total, number) => total + number, 0)

function questionsIn(
  bytes: Buffer,
  count: number
): { questions: Packet['questions']; offset: number } {
  const questions: { name: string; type: number }[] = []
  let offset = HEADER_BYTES
  for (let index = 0; index < count; index += 1) {
    const { name, end } = dnsNameAt(bytes, offset)
    if (end + QUESTION_TAIL > bytes.length) throw new Error('truncated')
    questions.push({ name, type: bytes.readUInt16BE(end) })
    offset = end + QUESTION_TAIL
  }
  return { questions, offset }
}

function recordAt(packet: Buffer, offset: number): DnsRecord {
  const { name, end } = dnsNameAt(packet, offset)
  if (end + RECORD_HEAD > packet.length) throw new Error('truncated')
  const start = end + RECORD_HEAD
  const length = packet.readUInt16BE(end + 8)
  if (start + length > packet.length) throw new Error('truncated')
  return {
    name,
    type: packet.readUInt16BE(end),
    ttl: packet.readUInt32BE(end + 4),
    start,
    length,
    packet
  }
}

function recordsIn(packet: Buffer, from: number, count: number): DnsRecord[] {
  const records: DnsRecord[] = []
  let offset = from
  for (let index = 0; index < count; index += 1) {
    const record = recordAt(packet, offset)
    records.push(record)
    offset = record.start + record.length
  }
  return records
}

// A packet that claims more entries than any real one holds is not read.
function packetFrom(bytes: Buffer): Packet | null {
  const [questionCount = 0, ...recordCounts] = [4, 6, 8, 10].map((offset) =>
    bytes.readUInt16BE(offset)
  )
  if (questionCount + sum(recordCounts) > MAX_ENTRIES) return null
  const { questions, offset } = questionsIn(bytes, questionCount)
  const isResponse = (bytes.readUInt16BE(2) & RESPONSE_FLAG) !== 0
  return { isResponse, questions, records: recordsIn(bytes, offset, sum(recordCounts)) }
}

// Null for bytes that are not a packet this reads: anyone on the network can
// send one, so nothing about it is taken on trust.
export function decodePacket(bytes: unknown): Packet | null {
  if (!Buffer.isBuffer(bytes)) return null
  if (bytes.length < HEADER_BYTES || bytes.length > MAX_PACKET_BYTES) return null
  try {
    return packetFrom(bytes)
  } catch {
    return null
  }
}
