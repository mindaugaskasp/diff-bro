import { afterEach, describe, expect, it } from 'vitest'
import {
  type RawSocket,
  connectionOver
} from '../../../../../src/Modules/LAN/Infrastructure/Connection/connectionOver'
import { encodeFrame } from '../../../../../src/Modules/LAN/Infrastructure/Connection/encodeFrame'
import { SOCKET_LIMITS } from '../../../../../src/Modules/LAN/Infrastructure/Connection/socketLimits'
import { ANA } from '../../fakes'

const MEBI = 1024 * 1024
const FULL = 25 * MEBI
const LENGTH_BYTES = 4

interface Peer {
  readonly socket: RawSocket
  readonly say: (event: string, payload?: Buffer) => void
  readonly isDropped: () => boolean
}

const open: Peer[] = []

// A socket the test speaks through. Destroying it closes it, as the platform does.
function peerAt(remoteAddress: string): Peer {
  const listeners = new Map<string, ((payload: Buffer) => void)[]>()
  const seen = { destroys: 0 }
  const say: Peer['say'] = (event, payload = Buffer.alloc(0)) => {
    for (const listener of listeners.get(event) ?? []) listener(payload)
  }
  const socket: RawSocket = {
    remoteAddress,
    setTimeout: (): void => undefined,
    on: (event, listener) => listeners.set(event, [...(listeners.get(event) ?? []), listener]),
    ['write']: () => true,
    end: () => undefined,
    destroy: (): void => {
      seen.destroys += 1
      if (seen.destroys === 1) say('close')
    }
  }
  const peer = { socket, say, isDropped: (): boolean => seen.destroys > 0 }
  open.push(peer)
  return peer
}

function headOf(bodyLength: number): Buffer {
  const head = encodeFrame({ type: 'item', fp: ANA }, null)
  head.writeUInt32BE(bodyLength, head.length - LENGTH_BYTES)
  return head
}

// Announces an item of that many bytes and sends none of them.
function announcing(remoteAddress: string, bodyLength: number): Peer {
  const peer = peerAt(remoteAddress)
  connectionOver(peer.socket, () => undefined)
  peer.say('data', headOf(bodyLength))
  return peer
}

afterEach(() => {
  for (const peer of open.splice(0)) peer.socket.destroy()
})

describe('connectionOver, under the cap on what every connection may buffer together', () => {
  it('caps it at sixty-four mebibytes: two whole items and a part of a third', () => {
    expect(SOCKET_LIMITS.maxBufferedBytes).toBe(64 * MEBI)
  })

  it('drops the connection whose item would not fit, whichever address it comes from', () => {
    const first = announcing('192.168.1.5', FULL)
    const second = announcing('192.168.1.6', FULL)
    const third = announcing('192.168.1.7', FULL)
    const fitting = announcing('192.168.1.8', 14 * MEBI)
    const late = announcing('192.168.1.9', 1)
    expect([first, second, fitting].map((peer) => peer.isDropped())).toEqual([false, false, false])
    expect([third, late].map((peer) => peer.isDropped())).toEqual([true, true])
  })

  it('makes room again when an item has arrived whole', () => {
    const frames: unknown[] = []
    const first = peerAt('192.168.1.5')
    connectionOver(first.socket, (frame) => frames.push(frame))
    first.say('data', headOf(FULL))
    announcing('192.168.1.6', FULL)
    expect(announcing('192.168.1.7', FULL).isDropped()).toBe(true)
    first.say('data', Buffer.alloc(FULL))
    expect(frames).toHaveLength(1)
    expect(announcing('192.168.1.8', FULL).isDropped()).toBe(false)
  })

  it('makes room again when a connection faults mid-item', () => {
    const first = announcing('192.168.1.5', FULL)
    announcing('192.168.1.6', FULL)
    first.say('error')
    expect(first.isDropped()).toBe(true)
    expect(announcing('192.168.1.7', FULL).isDropped()).toBe(false)
  })

  it('makes room again when a connection closes mid-item', () => {
    const first = announcing('192.168.1.5', FULL)
    announcing('192.168.1.6', FULL)
    first.say('close')
    expect(announcing('192.168.1.7', FULL).isDropped()).toBe(false)
    expect(announcing('192.168.1.8', FULL).isDropped()).toBe(true)
  })
})
