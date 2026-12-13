// The one file that knows where the multicast side of sharing on the local
// network lives. The suite beside it was frozen through the conversion; only
// these bindings moved.
//
// No packet leaves this machine: the socket is a recording fake, put in place
// of the platform's before the code under test is loaded, and checked.
import { EventEmitter } from 'node:events'
import realDgram, * as dgramByName from 'node:dgram'
import { syncBuiltinESMExports } from 'node:module'
import { vi } from 'vitest'

interface Sent {
  // The interface it left by.
  readonly via: string
  readonly port: number
  readonly group: string
  readonly bytes: Buffer
}

type Listener = (...given: unknown[]) => void

// The multicast socket, as the code under test used it.
export interface Wire {
  readonly used: {
    options: unknown
    boundPort: number | null
    multicastTtl: number | null
    isLoopedBack: boolean | null
    closes: number
    via: string
  }
  readonly memberships: [string, string][]
  readonly sent: Sent[]
  // Interfaces that refuse a membership or a send.
  readonly broken: Set<string>
  // A packet arriving from an address, and the socket failing.
  readonly receive: (bytes: Buffer, from: string) => void
  readonly fail: (fault: Error) => void
}

function newWire(options: unknown): { wire: Wire; socket: object } {
  const emitter = new EventEmitter()
  const used: Wire['used'] = {
    options,
    boundPort: null,
    multicastTtl: null,
    isLoopedBack: null,
    closes: 0,
    via: ''
  }
  const memberships: [string, string][] = []
  const sent: Sent[] = []
  const broken = new Set<string>()
  const refuseBroken = (address: string): void => {
    if (broken.has(address)) throw new Error('EADDRNOTAVAIL')
  }
  const socket = {
    on: (event: string, listener: Listener): unknown => emitter.on(event, listener),
    once: (event: string, listener: Listener): unknown => emitter.once(event, listener),
    bind: (port: number, onBound: () => void): void => {
      used.boundPort = port
      queueMicrotask(onBound)
    },
    ['setMulticastTTL']: (hops: number): void => {
      used.multicastTtl = hops
    },
    ['setMulticastLoopback']: (isLoopedBack: boolean): void => {
      used.isLoopedBack = isLoopedBack
    },
    addMembership: (group: string, address: string): void => {
      refuseBroken(address)
      memberships.push([group, address])
    },
    ['setMulticastInterface']: (address: string): void => {
      refuseBroken(address)
      used.via = address
    },
    send: (...[bytes, port, group, onSent]: [Buffer, number, string, () => void]): void => {
      sent.push({ via: used.via, port, group, bytes })
      onSent()
    },
    // A second close throws, as the platform's does.
    close: (onClosed: () => void): void => {
      used.closes += 1
      if (used.closes > 1) throw new Error('ERR_SOCKET_DGRAM_NOT_RUNNING')
      onClosed()
    }
  }
  const wire: Wire = {
    used,
    memberships,
    sent,
    broken,
    receive: (bytes, from) => void emitter.emit('message', bytes, { address: from }),
    fail: (fault) => void emitter.emit('error', fault)
  }
  return { wire, socket }
}

const wires: Wire[] = []
const fakeSocket = (options: unknown): never => {
  const { wire, socket } = newWire(options)
  wires.push(wire)
  return socket as never
}

vi.spyOn(realDgram, 'createSocket').mockImplementation(fakeSocket)
syncBuiltinESMExports()

// The code under test imports the socket by name, so that is what is checked.
if (!vi.isMockFunction(dgramByName.createSocket)) {
  throw new Error('refusing to go on: the socket is the platform’s own')
}

const { openDiscovery: moduleOpenDiscovery } =
  await import('../../../src/Modules/LAN/Infrastructure/Discovery/openDiscovery')

export interface Peer {
  readonly fp: string
  readonly name: string
  readonly port: number
  readonly version: number
  readonly ttl: number
  readonly addr?: string
  // Where it is reached, and where its packet came from.
  readonly address: string
  readonly source: string
}

export interface Discovery {
  readonly announce: () => Promise<unknown>
  readonly query: () => Promise<unknown>
  // One packet per interface, built for that interface's own address.
  readonly sendEach: (build: (address: string) => Buffer | null) => Promise<unknown>
  readonly close: () => Promise<unknown>
}

export interface Opening {
  readonly addresses: readonly string[]
  readonly announcement: (address: string) => Buffer | null
  readonly onPeer: (peer: Peer) => void
}

export async function openDiscovery(
  opening: Opening
): Promise<{ discovery: Discovery; wire: Wire }> {
  const before = wires.length
  const discovery = await moduleOpenDiscovery(opening as never)
  const wire = wires[before]
  if (!wire) throw new Error('refusing to go on: the socket was not the recording one')
  return { discovery, wire }
}

// A socket that fails to bind.
export async function failedDiscovery(opening: Opening): Promise<unknown> {
  const before = wires.length
  const pending: Promise<unknown> = moduleOpenDiscovery(opening as never)
  wires[before]?.fail(new Error('EADDRINUSE'))
  return pending.then(
    () => null,
    (fault: unknown) => fault
  )
}
