// The one file that knows where the pure rules of sharing on the local network
// live. The suites beside it were frozen through the conversion; only these
// bindings moved.
import { Admission } from '../../../src/Modules/LAN/Domain/Throttle/Admission'
import { cleanPeerName as moduleCleanPeerName } from '../../../src/Modules/LAN/Domain/Peer/cleanPeerName'
import { FRAME_LIMITS as MODULE_LIMITS } from '../../../src/Modules/LAN/Domain/Frame/frameLimits'
import { isValidHeader as moduleIsValidHeader } from '../../../src/Modules/LAN/Domain/Frame/isValidHeader'
import { PeerTable as ModulePeerTable } from '../../../src/Modules/LAN/Domain/Peer/PeerTable'
import { RateLimit as ModuleRateLimit } from '../../../src/Modules/LAN/Domain/Throttle/RateLimit'
import { shownPeers as moduleShownPeers } from '../../../src/Modules/LAN/Domain/Peer/shownPeers'
import { announcementsFrom as moduleAnnouncementsFrom } from '../../../src/Modules/LAN/Infrastructure/Discovery/announcementsFrom'
import { burstRunner as moduleBurstRunner } from '../../../src/Modules/LAN/Infrastructure/Discovery/burstRunner'
import { decodePacket as moduleDecodePacket } from '../../../src/Modules/LAN/Infrastructure/Discovery/decodePacket'
import { encodeAnnouncement as moduleEncodeAnnouncement } from '../../../src/Modules/LAN/Infrastructure/Discovery/encodeAnnouncement'
import { encodeFrame as moduleEncodeFrame } from '../../../src/Modules/LAN/Infrastructure/Connection/encodeFrame'
import { encodeQuery as moduleEncodeQuery } from '../../../src/Modules/LAN/Infrastructure/Discovery/encodeQuery'
import { frameReader as moduleFrameReader } from '../../../src/Modules/LAN/Infrastructure/Connection/frameReader'
import { isPrivateAddress as moduleIsPrivateAddress } from '../../../src/Modules/LAN/Infrastructure/PrivateAddress/isPrivateAddress'
import { isServiceQuestion as moduleIsServiceQuestion } from '../../../src/Modules/LAN/Infrastructure/Discovery/isServiceQuestion'
import { MDNS } from '../../../src/Modules/LAN/Infrastructure/Discovery/mdns'
import {
  type InterfaceTable,
  privateInterfaceAddresses as modulePrivateAddresses
} from '../../../src/Modules/LAN/Infrastructure/PrivateAddress/privateInterfaceAddresses'
import { reachableAt as moduleReachableAt } from '../../../src/Modules/LAN/Infrastructure/Discovery/reachableAt'
import { readComputerName } from '../../../src/Modules/LAN/Infrastructure/Runtime/readComputerName'
import type { Packet } from '../../../src/Modules/LAN/Infrastructure/Discovery/Packet'

type Fields = Readonly<Record<string, unknown>>

// ── addresses ────────────────────────────────────────────────────────────────

export function isPrivateAddress(address: unknown): boolean {
  return moduleIsPrivateAddress(address)
}

export interface InterfaceAddress {
  readonly address: string
  readonly family: unknown
  readonly name: string
  readonly scopeid?: number
}

// The addresses of this machine that sharing may bind to.
export function privateInterfaceAddresses(table: unknown): InterfaceAddress[] {
  return modulePrivateAddresses(table as InterfaceTable)
}

// The address a peer named for itself when it is a private one, else where its packet came from.
export function reachableAt(named: unknown, source: string): string {
  return moduleReachableAt(named, source)
}

// ── frames ───────────────────────────────────────────────────────────────────

export const FRAME_LIMITS = { header: MODULE_LIMITS.header, ['item']: MODULE_LIMITS.sealed }

export function isValidHeader(header: unknown): boolean {
  return moduleIsValidHeader(header)
}

export function encodeFrame(header: unknown, body?: Buffer | null): Buffer {
  return moduleEncodeFrame(header, body)
}

interface Frame {
  readonly header: Fields
  readonly body: Buffer | null
}

export interface FrameReader {
  // The frames a chunk completed. Throws for bytes that are not a frame it takes.
  readonly push: (chunk: Buffer) => Frame[]
  readonly isMidFrame: () => boolean
}

export function frameReader(accept?: (header: Fields) => boolean): FrameReader {
  return moduleFrameReader(accept) as FrameReader
}

// ── finding peers ────────────────────────────────────────────────────────────

export const SERVICE: string = MDNS.service
export const ANNOUNCE_TTL: number = MDNS.announceTtl

export function encodeQuery(): Buffer {
  return moduleEncodeQuery()
}

export interface Announcement {
  readonly fp: string
  readonly name: string
  readonly port: number
  readonly ttl?: number
  // The sender's own interface address.
  readonly addr?: string
}

export function encodeAnnouncement(announcement: Announcement): Buffer {
  return moduleEncodeAnnouncement(announcement)
}

// Null for bytes that are not a packet this reads.
export function decodePacket(bytes: unknown): unknown {
  return moduleDecodePacket(bytes)
}

export function isServiceQuestion(packet: unknown): boolean {
  return moduleIsServiceQuestion(packet as Packet | null)
}

export interface Announced {
  readonly fp: string
  readonly name: string
  readonly port: number
  readonly version: number
  readonly ttl: number
  readonly addr?: string
}

export function announcementsFrom(packet: unknown): Announced[] {
  return moduleAnnouncementsFrom(packet as Packet | null)
}

export function cleanPeerName(name: unknown, maxChars: number): string {
  return moduleCleanPeerName(name, maxChars)
}

// ── the peers seen ───────────────────────────────────────────────────────────

// The table's own caps; the suite fills it to each and one past.
export const MAX_PEERS = 256
export const MAX_PER_ADDRESS = 16

export interface Seen {
  readonly fp: string
  readonly name: string
  readonly port: number
  readonly address: string
  readonly ttl: number
  readonly version: number
}

export interface PeerRow {
  readonly fp: string
  readonly name: string
  readonly version: number
}

export interface PeerTable {
  // Whether what is shown changed.
  readonly isChangeSeen: (peer: Seen, now: number) => boolean
  // Forgets the peers whose announcements ran out; whether any did.
  readonly isAnyExpired: (now: number) => boolean
  readonly rows: () => PeerRow[]
  readonly endpointOf: (fingerprint: string) => { address: string; port: number } | null
  readonly clear: () => void
}

export function peerTable(self?: string): PeerTable {
  const table = new ModulePeerTable(self ?? null)
  return {
    isChangeSeen: (peer, now) => table.noteSighting(peer, now) === 'changed',
    isAnyExpired: (now) => table.forgetExpired(now) > 0,
    rows: () => table.rows(),
    endpointOf: (fingerprint) => table.endpointOf(fingerprint),
    clear: (): void => {
      table.clear()
    }
  }
}

export interface ShownPeer extends PeerRow {
  readonly isTrusted: boolean
}

// A peer the user already trusts goes by the name they gave it.
export function shownPeers(
  peers: readonly PeerRow[],
  trusted: readonly { fingerprint: string; label: string }[]
): ShownPeer[] {
  return moduleShownPeers(peers, trusted)
}

// ── limits ───────────────────────────────────────────────────────────────────

export interface RateLimit {
  readonly allow: (key: string, now: number) => boolean
  // How many keys it still remembers.
  readonly size: () => number
}

export function rateLimit(limit: number, windowMs: number): RateLimit {
  const rate = new ModuleRateLimit(limit, windowMs)
  return { ['allow']: (key, now) => rate.isAllowed(key, now), size: () => rate.size() }
}

// Runs once, a while after the first of a burst of calls.
export function burstRunner(run: () => void, delayMs: number): () => void {
  return moduleBurstRunner(run, delayMs)
}

// How many connections one address may hold; the suite opens that many and one more.
export const MAX_PER_REMOTE = 4

export interface Admitting {
  readonly admit: (remote: string) => boolean
  readonly release: (remote: string) => void
}

export function admission(): Admitting {
  const open = new Admission()
  return {
    ['admit']: (remote) => open.isAdmitted(remote),
    release: (remote): void => {
      open.release(remote)
    }
  }
}

// ── this computer's name ─────────────────────────────────────────────────────

export interface Computer {
  readonly platform: string
  readonly env: Readonly<Record<string, string | undefined>>
  readonly hostname: () => string
  // Runs a program and answers what it printed.
  readonly run: (file: string, args: string[]) => Promise<string>
}

export function computerName(computer: Computer): Promise<string> {
  return readComputerName(computer)
}
