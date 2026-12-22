import { cleanPeerName } from '../../Domain/Peer/cleanPeerName'
import { IPV4 } from './ipv4'
import { MDNS } from './mdns'
import type { DnsRecord } from './DnsRecord'
import type { Packet } from './Packet'

export interface Announced {
  readonly fp: string
  readonly name: string
  readonly port: number
  readonly version: number
  readonly ttl: number
  readonly addr?: string
}

const FINGERPRINT = /^[0-9a-f]{32}$/
const KNOWN_VERSIONS = ['1', '2']
const NAME_CHARS = 64
const LAST_PORT = 65_535

// A Map, not an object: a field named `constructor` must not be found.
function detailsOf({ packet, start, length }: DnsRecord): ReadonlyMap<string, string> {
  const details = new Map<string, string>()
  const stop = start + length
  let offset = start
  while (offset < stop) {
    const size = packet.readUInt8(offset)
    const text = packet.toString('utf8', offset + 1, Math.min(offset + 1 + size, stop))
    const equals = text.indexOf('=')
    if (equals > 0) details.set(text.slice(0, equals), text.slice(equals + 1))
    offset += 1 + size
  }
  return details
}

function portOf(text: string | undefined): number | null {
  const port = Number(text)
  return Number.isInteger(port) && port > 0 && port <= LAST_PORT ? port : null
}

// Who announced: a fingerprint that is exactly one, speaking a version this app knows.
function identityOf(details: ReadonlyMap<string, string>): { fp: string; version: number } | null {
  const version = KNOWN_VERSIONS.indexOf(details.get('v') ?? '') + 1
  const fingerprint = details.get('fp') ?? ''
  return version > 0 && FINGERPRINT.test(fingerprint) ? { fp: fingerprint, version } : null
}

function peerOf(details: ReadonlyMap<string, string>, ttl: number): Announced | null {
  const identity = identityOf(details)
  const port = portOf(details.get('port'))
  const name = details.get('name')
  if (!identity || port === null || name === undefined) return null
  const peer = { ...identity, name: cleanPeerName(name, NAME_CHARS), port, ttl }
  const addr = details.get('addr') ?? ''
  return IPV4.test(addr) ? { ...peer, addr } : peer
}

// Anyone can send a record: it only counts when it is filed under the
// fingerprint it carries.
export function announcementsFrom(packet: Packet | null): Announced[] {
  if (!packet?.isResponse) return []
  const suffix = `.${MDNS.service}`
  return packet.records
    .filter((record) => record.type === MDNS.text && record.name.toLowerCase().endsWith(suffix))
    .flatMap((record) => {
      const peer = peerOf(detailsOf(record), record.ttl)
      const [filedUnder = ''] = record.name.split('.')
      return peer?.fp === filedUnder.toLowerCase() ? [peer] : []
    })
}
