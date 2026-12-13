// The one file that knows where the sharing session lives: what is opened and
// closed when sharing turns on and off, and what is told to whom. The suite
// beside it was frozen through the conversion; only these bindings moved.
//
// No socket is opened here: the listener and the multicast socket are
// recording stand-ins, and the machine's interfaces are what the suite says.
import { lanSession } from '../../../src/Modules/LAN/index'
import { ipv4AddressesOf } from '../../../src/Modules/LAN/Infrastructure/PrivateAddress/ipv4AddressesOf'
import { sessionDiscovery } from '../../../src/Modules/LAN/Infrastructure/Discovery/sessionDiscovery'
import { announcementsFrom, decodePacket } from './subject'

type Fields = Readonly<Record<string, unknown>>

interface ListenHandlers {
  readonly onFrame: (frame: unknown, connection: unknown) => void
  readonly isAccepted?: (header: Fields) => boolean
  readonly onClose?: (connection: unknown) => void
}

interface DiscoveryOpening {
  readonly addresses: readonly string[]
  readonly announcement: (address: string) => Buffer | null
  readonly onPeer: (peer: unknown) => void
}

// One packet this computer sent about itself, or null where it had nothing to say.
export interface Told {
  readonly via: string
  readonly name: string
  readonly port: number
  readonly ttl: number
}

// The outside world, as the suite sets it and as the session left it.
export const world = {
  // This machine's interfaces now.
  interfaces: [] as { address: string; family: string | number }[],
  // When set, the listener opens only once the suite calls it.
  listenGate: null as Promise<void> | null,
  canDiscover: true,
  doesCloseFail: false,
  port: 4000 as number | null,
  // What happened, in order.
  events: [] as string[],
  told: [] as (Told | null)[],
  listenedOn: [] as string[][],
  handlers: null as ListenHandlers | null,
  opening: null as DiscoveryOpening | null
}

function toldOf(via: string, bytes: Buffer | null): Told | null {
  const [peer] = bytes ? announcementsFrom(decodePacket(bytes)) : []
  return peer ? { via, name: peer.name, port: peer.port, ttl: peer.ttl } : null
}

function fakeDiscovery(opening: DiscoveryOpening): Fields {
  const sendEach = (build: (address: string) => Buffer | null): Promise<void> => {
    for (const address of opening.addresses) world.told.push(toldOf(address, build(address)))
    return Promise.resolve()
  }
  return {
    announce: (): Promise<void> => {
      world.events.push('announce')
      return sendEach(opening.announcement)
    },
    query: (): Promise<void> => {
      world.events.push('query')
      return Promise.resolve()
    },
    sendEach: (build: (address: string) => Buffer | null): Promise<void> => {
      world.events.push('send')
      return sendEach(build)
    },
    close: (): Promise<void> => {
      world.events.push('discovery closed')
      if (world.doesCloseFail) throw new Error('ERR_SOCKET_DGRAM_NOT_RUNNING')
      return Promise.resolve()
    }
  }
}

// The two sockets, as recording stand-ins. Discovery is the module's own over
// a multicast socket that keeps the packets it is handed.
function socketsFor(selfFp: string): never {
  return {
    interfaceAddresses: (): string[] => ipv4AddressesOf(world.interfaces),
    listen: async (addresses: string[], handlers: ListenHandlers): Promise<Fields> => {
      world.events.push('listen')
      world.listenedOn.push(addresses)
      world.handlers = handlers
      await world.listenGate
      return {
        port: world.port,
        close: (): Promise<void> => {
          world.events.push('listener closed')
          return Promise.resolve()
        }
      }
    },
    discover: sessionDiscovery(selfFp, ((opening: DiscoveryOpening): Promise<Fields> => {
      world.events.push('discover')
      world.opening = opening
      return world.canDiscover
        ? Promise.resolve(fakeDiscovery(opening))
        : Promise.reject(new Error('EADDRINUSE'))
    }) as never)
  } as never
}

export function resetWorld(): void {
  Object.assign(world, {
    interfaces: [{ address: '192.168.1.5', family: 'IPv4' }],
    listenGate: null,
    canDiscover: true,
    doesCloseFail: false,
    port: 4000,
    events: [],
    told: [],
    listenedOn: [],
    handlers: null,
    opening: null
  })
}

// ── the session ──────────────────────────────────────────────────────────────

export interface Settings {
  readonly isEnabled: boolean
  // Whether this computer announces itself to others.
  readonly isVisible: boolean
  readonly name: string
}

export interface Seen {
  readonly fp: string
  readonly name: string
  readonly port: number
  readonly version: number
  readonly ttl: number
  readonly address: string
  readonly source: string
  readonly addr?: string
}

export interface Session {
  readonly start: () => Promise<unknown>
  readonly stop: () => Promise<unknown>
  readonly apply: (settings: Settings) => Promise<unknown>
  // What answers a frame of one type; a frame nobody answers drops its sender.
  readonly on: (type: string, handler: (frame: unknown, connection: unknown) => void) => void
  // Asked once a frame's header is in, before its body is kept.
  readonly accept: (type: string, check: (header: Fields) => boolean) => void
  readonly onClosed: (handler: (connection: unknown) => void) => void
  readonly onPeerSeen: (handler: (fingerprint: string) => void) => void
  readonly endpointOf: (fingerprint: string) => { address: string; port: number } | null
  readonly peers: () => { fp: string; name: string; version: number }[]
  readonly isOnline: () => boolean
  readonly settings: () => Settings
  // How often it said something changed, and what it logged.
  readonly changes: () => number
  readonly logLines: () => string[]
}

export function openSession(settings: Settings, selfFp: string, now: () => number): Session {
  const seen = { changes: 0, logged: [] as string[] }
  const lan = lanSession({
    settings,
    selfFp,
    now,
    sockets: socketsFor(selfFp),
    onChange: (): void => {
      seen.changes += 1
    },
    log: (message: string): void => {
      seen.logged.push(message)
    }
  })
  return {
    ...lan,
    on: (type, handler): void => {
      lan.on(type, handler)
    },
    accept: (type, check): void => {
      lan.accept(type, check)
    },
    onClosed: (handler): void => {
      lan.onClosed(handler)
    },
    changes: () => seen.changes,
    logLines: () => seen.logged
  }
}

// ── what reaches the session from outside ────────────────────────────────────

export function arrive(frame: unknown, connection: unknown): void {
  world.handlers?.onFrame(frame, connection)
}

export function isAccepted(header: Fields): boolean {
  return world.handlers?.isAccepted?.(header) ?? false
}

export function closeConnection(connection: unknown): void {
  world.handlers?.onClose?.(connection)
}

export function announce(peer: Seen): void {
  world.opening?.onPeer(peer)
}
