// The one file that knows where the pure rules of sharing on the local network
// live. The suites beside it are frozen through the conversion; only these
// bindings move.
import * as legacyComputerName from '../../../src/main/lan/computerName.js'
import * as legacyMdns from '../../../src/main/lan/dnsSd.js'
import * as legacyFrames from '../../../src/main/lan/frames.js'
import { cleanPeerName as legacyCleanPeerName } from '../../../src/main/lan/peerName.js'
import * as legacyPeers from '../../../src/main/lan/peers.js'
import * as legacyAddress from '../../../src/main/lan/privateAddress.js'
import * as legacyLimit from '../../../src/main/lan/rateLimit.js'
import * as legacyServer from '../../../src/main/lan/server.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── addresses ────────────────────────────────────────────────────────────────

export function isPrivateAddress(address: unknown): boolean {
  return ask(legacyAddress.isPrivateAddress, address) as boolean
}

export interface InterfaceAddress {
  readonly address: string
  readonly family: unknown
  readonly name: string
  readonly scopeid?: number
}

// The addresses of this machine that sharing may bind to.
export function privateInterfaceAddresses(table: unknown): InterfaceAddress[] {
  return ask(legacyAddress.privateInterfaceAddresses, table) as InterfaceAddress[]
}

// The address a peer named for itself when it is a private one, else where its packet came from.
export function reachableAt(named: unknown, source: string): string {
  return ask(legacyAddress.reachableAt, named, source) as string
}

// ── frames ───────────────────────────────────────────────────────────────────

export const FRAME_LIMITS = legacyFrames.FRAME_LIMITS

export function isValidHeader(header: unknown): boolean {
  return ask(legacyFrames.validateHeader, header) as boolean
}

export function encodeFrame(header: unknown, body?: Buffer | null): Buffer {
  return ask(legacyFrames.encodeFrame, header, body) as Buffer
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
  return ask(legacyFrames.createFrameReader, accept ? { accept } : undefined) as FrameReader
}

// ── finding peers ────────────────────────────────────────────────────────────

export const SERVICE = legacyMdns.SERVICE as string
export const ANNOUNCE_TTL = legacyMdns.ANNOUNCE_TTL as number

export function encodeQuery(): Buffer {
  return ask(legacyMdns.encodeQuery) as Buffer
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
  return ask(legacyMdns.encodeAnnouncement, announcement) as Buffer
}

// Null for bytes that are not a packet this reads.
export function decodePacket(bytes: unknown): unknown {
  return ask(legacyMdns.decodePacket, bytes)
}

export function isServiceQuestion(packet: unknown): boolean {
  return ask(legacyMdns.asksForService, packet) as boolean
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
  return ask(legacyMdns.announcementsFrom, packet) as Announced[]
}

export function cleanPeerName(name: unknown, maxChars: number): string {
  return ask(legacyCleanPeerName, name, maxChars) as string
}

// ── the peers seen ───────────────────────────────────────────────────────────

export const MAX_PEERS = legacyPeers.MAX_PEERS as number
export const MAX_PER_ADDRESS = legacyPeers.MAX_PER_ADDRESS as number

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
  const table = ask(
    legacyPeers.createPeerTable,
    self === undefined ? undefined : { self }
  ) as Record<string, (...given: unknown[]) => unknown>
  return {
    isChangeSeen: (peer, now) => table['saw']?.(peer, now) as boolean,
    isAnyExpired: (now) => table['expire']?.(now) as boolean,
    rows: () => table['list']?.() as PeerRow[],
    endpointOf: (fingerprint) =>
      table['endpointOf']?.(fingerprint) as { address: string; port: number } | null,
    clear: () => void table['clear']?.()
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
  const rows = ask(legacyPeers.peerRows, peers, trusted) as (PeerRow & Record<'trusted', boolean>)[]
  return rows.map(({ ['trusted']: isTrusted, ...row }) => ({ ...row, isTrusted }))
}

// ── limits ───────────────────────────────────────────────────────────────────

export interface RateLimit {
  readonly allow: (key: string, now: number) => boolean
  // How many keys it still remembers.
  readonly size: () => number
}

export function rateLimit(limit: number, windowMs: number): RateLimit {
  return ask(legacyLimit.createRateLimit, { limit, windowMs }) as RateLimit
}

// Runs once, a while after the first of a burst of calls.
export function burstRunner(run: () => void, delayMs: number): () => void {
  return ask(legacyLimit.coalesce, run, delayMs) as () => void
}

export const MAX_PER_REMOTE = legacyServer.MAX_PER_REMOTE as number

export interface Admission {
  readonly admit: (remote: string) => boolean
  readonly release: (remote: string) => void
}

export function admission(): Admission {
  return ask(legacyServer.createAdmission) as Admission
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
  return ask(legacyComputerName.readComputerName, computer) as Promise<string>
}
