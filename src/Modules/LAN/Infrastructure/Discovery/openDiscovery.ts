import { type Socket, createSocket } from 'node:dgram'
import type { Heard } from '../../Application/Ports/Sockets'
import { announcementsFrom } from './announcementsFrom'
import { decodePacket } from './decodePacket'
import { encodeQuery } from './encodeQuery'
import { isPrivateAddress } from '../PrivateAddress/isPrivateAddress'
import { isServiceQuestion } from './isServiceQuestion'
import { MDNS } from './mdns'
import { reachableAt } from './reachableAt'

type Build = (address: string) => Buffer | null

export interface MulticastOpening {
  readonly addresses: readonly string[]
  // What this computer says of itself on one interface, or null for nothing.
  readonly announcement: Build
  readonly onPeer: (peer: Heard) => void
}

export interface Multicast {
  readonly announce: () => Promise<unknown>
  readonly query: () => Promise<unknown>
  // One packet per interface, built for that interface's own address.
  readonly sendEach: (build: Build) => Promise<unknown>
  readonly close: () => Promise<unknown>
}

const ANSWER_GAP_MS = 250

// An error has already closed it, and closing a closed socket throws.
function closeOnce(socket: Socket): Promise<void> {
  return new Promise((done) => {
    try {
      socket.close(() => {
        done()
      })
    } catch {
      done()
    }
  })
}

// An interface that refuses a packet is passed over.
function sendVia(socket: Socket, address: string, bytes: Buffer): Promise<void> {
  return new Promise((done) => {
    try {
      socket.setMulticastInterface(address)
      socket.send(bytes, MDNS.port, MDNS.group, () => {
        done()
      })
    } catch {
      done()
    }
  })
}

function senderOver(socket: Socket, addresses: readonly string[]): Multicast['sendEach'] {
  return (build) =>
    Promise.all(
      addresses.map((address) => {
        const bytes = build(address)
        return bytes ? sendVia(socket, address, bytes) : Promise.resolve()
      })
    )
}

function joinGroup(socket: Socket, addresses: readonly string[]): void {
  socket.setMulticastTTL(1)
  socket.setMulticastLoopback(true)
  for (const address of addresses) {
    try {
      socket.addMembership(MDNS.group, address)
    } catch {
      continue
    }
  }
}

// A flood of questions gets one answer per gap: dropping the rest would hide
// this computer for a minute, and answering each would amplify.
function answerer(announce: () => Promise<unknown>): { soon: () => void; cancel: () => void } {
  const held: { timer: ReturnType<typeof setTimeout> | null } = { timer: null }
  return {
    soon: (): void => {
      held.timer ??= setTimeout(() => {
        held.timer = null
        void announce()
      }, ANSWER_GAP_MS)
    },
    cancel: (): void => {
      if (held.timer) clearTimeout(held.timer)
    }
  }
}

// A packet from an address that is not private is dropped unread.
function hear(socket: Socket, onQuestion: () => void, onPeer: MulticastOpening['onPeer']): void {
  socket.on('message', (bytes, { address: source }) => {
    if (!isPrivateAddress(source)) return
    const packet = decodePacket(bytes)
    if (isServiceQuestion(packet)) {
      onQuestion()
      return
    }
    for (const peer of announcementsFrom(packet)) {
      onPeer({ ...peer, address: reachableAt(peer.addr, source), source })
    }
  })
  socket.on('error', () => void closeOnce(socket))
}

// The one multicast socket: UDP 5353, one hop, joined on private interfaces only.
export function openDiscovery({
  addresses,
  announcement,
  onPeer
}: MulticastOpening): Promise<Multicast> {
  const socket = createSocket({ type: 'udp4', reuseAddr: true })
  const sendEach = senderOver(socket, addresses)
  const announce = (): Promise<unknown> => sendEach(announcement)
  const answer = answerer(announce)
  hear(socket, answer.soon, onPeer)
  return new Promise((resolve, reject) => {
    socket.once('error', reject)
    socket.bind(MDNS.port, () => {
      joinGroup(socket, addresses)
      resolve({
        announce,
        query: () => sendEach(() => encodeQuery()),
        sendEach,
        close: () => {
          answer.cancel()
          return closeOnce(socket)
        }
      })
    })
  })
}
