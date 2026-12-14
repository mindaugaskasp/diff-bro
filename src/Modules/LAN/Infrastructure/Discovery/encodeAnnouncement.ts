import { LAN_PROTOCOL_VERSION } from '../../Domain/Peer/lanProtocolVersion'
import { dnsBytes } from './dnsBytes'
import { IPV4 } from './ipv4'
import { MDNS } from './mdns'

export interface Announcement {
  readonly fp: string
  readonly name: string
  readonly port: number
  // Zero says goodbye.
  readonly ttl?: number | undefined
  // The sender's own interface: a router relaying mDNS between subnets replaces
  // the packet's source with its own address, which has nothing listening.
  readonly addr?: string | undefined
}

interface Written {
  readonly name: string
  readonly type: number
  readonly ttl: number
  readonly bytes: Buffer
  // Replaces what a listener cached, for the records about this one peer.
  readonly isFlushed?: boolean
}

const { uint16, uint32, lengthPrefixed, dnsName } = dnsBytes
const NAME_CHARS = 64
const NAME_BYTES = 200
const RESPONSE = 0x84_00

function record({ name, type, ttl, bytes, isFlushed = false }: Written): Buffer {
  const recordClass = MDNS.classIn | (isFlushed ? MDNS.cacheFlush : 0)
  const head = [uint16(type), uint16(recordClass), uint32(ttl), uint16(bytes.length)]
  return Buffer.concat([dnsName(name), ...head, bytes])
}

// Cut to 64 characters and 200 bytes, never mid-character.
function fitName(name: string): string {
  let chars = Array.from(name).slice(0, NAME_CHARS)
  while (Buffer.byteLength(chars.join('')) > NAME_BYTES) chars = chars.slice(0, -1)
  return chars.join('')
}

function detailsOf({ fp: fingerprint, name, port, addr }: Announcement): Buffer {
  const version = String(LAN_PROTOCOL_VERSION)
  const fields = [
    `v=${version}`,
    `fp=${fingerprint}`,
    `name=${fitName(name)}`,
    `port=${String(port)}`
  ]
  const isAddressed = addr !== undefined && IPV4.test(addr)
  return lengthPrefixed(isAddressed ? [...fields, `addr=${addr}`] : fields)
}

// A pointer from the service to this peer, its details, and where it listens.
export function encodeAnnouncement(announcement: Announcement): Buffer {
  const { fp: fingerprint, port, ttl = MDNS.announceTtl } = announcement
  const instance = `${fingerprint}.${MDNS.service}`
  const where = Buffer.concat([uint16(0), uint16(0), uint16(port), dnsName(`${fingerprint}.local`)])
  const about = { name: instance, ttl, isFlushed: true }
  return Buffer.concat([
    ...[0, RESPONSE, 0, 3, 0, 0].map(uint16),
    record({ name: MDNS.service, type: MDNS.pointer, ttl, bytes: dnsName(instance) }),
    record({ ...about, type: MDNS.text, bytes: detailsOf(announcement) }),
    record({ ...about, type: MDNS.server, bytes: where })
  ])
}
