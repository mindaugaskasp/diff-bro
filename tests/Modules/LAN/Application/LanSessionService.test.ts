import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FrameRouterService } from '../../../../src/Modules/LAN/Application/FrameRouterService'
import { LanSessionService } from '../../../../src/Modules/LAN/Application/LanSessionService'
import type {
  DiscoveryOpening,
  Sockets
} from '../../../../src/Modules/LAN/Application/Ports/Sockets'
import type { Presence } from '../../../../src/Modules/LAN/Application/Ports/Presence'

const SETTINGS = { isEnabled: true, isVisible: true, name: 'Me', theme: 'kept' }

interface World {
  addresses: string[]
  port: number | null
  readonly events: string[]
  readonly goodbyes: (Presence | null)[]
  opening: DiscoveryOpening | null
  changes: number
  isListenRefused: boolean
}

function socketsOver(world: World): Sockets {
  return {
    interfaceAddresses: () => world.addresses,
    listen: (): ReturnType<Sockets['listen']> => {
      world.events.push('listen')
      if (world.isListenRefused) return Promise.reject(new Error('EADDRINUSE'))
      return Promise.resolve({
        port: world.port,
        close: (): Promise<void> => {
          world.events.push('listener closed')
          return Promise.resolve()
        }
      })
    },
    discover: (opening): ReturnType<Sockets['discover']> => {
      Object.assign(world, { opening })
      return Promise.resolve({
        announce: (): Promise<void> => Promise.resolve(void world.events.push('announce')),
        query: (): Promise<void> => Promise.resolve(void world.events.push('query')),
        sayGoodbye: (gone): Promise<void> => Promise.resolve(void world.goodbyes.push(gone)),
        close: (): Promise<void> => Promise.resolve(void world.events.push('discovery closed'))
      })
    }
  }
}

function sessionOver(world: World, settings = SETTINGS): LanSessionService<typeof SETTINGS> {
  return new LanSessionService({
    settings,
    selfFp: 'ff'.repeat(16),
    sockets: socketsOver(world),
    frames: new FrameRouterService(),
    onChange: (): void => {
      Object.assign(world, { changes: world.changes + 1 })
    },
    now: () => 0
  })
}

const newWorld = (): World => ({
  addresses: ['192.168.1.5'],
  port: 4000,
  events: [],
  goodbyes: [],
  opening: null,
  changes: 0,
  isListenRefused: false
})

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('LanSessionService', () => {
  it('keeps the settings it was given whole, whatever else they hold', async () => {
    const session = sessionOver(newWorld())
    expect(session.settings()).toBe(SETTINGS)
    const next = { ...SETTINGS, name: 'Renamed', theme: 'dark' }
    await session.apply(next)
    expect(session.settings()).toBe(next)
  })

  it('says of itself only what is visible and bound', async () => {
    const world = newWorld()
    const session = sessionOver(world)
    await session.start()
    expect(world.opening?.presence()).toEqual({ name: 'Me', port: 4000 })
    await session.apply({ ...SETTINGS, isVisible: false })
    expect(world.goodbyes).toEqual([{ name: 'Me', port: 4000 }])
    expect(world.opening?.presence()).toBeNull()
  })

  it('has nothing to say of itself while no port could be bound', async () => {
    const world = { ...newWorld(), port: null }
    await sessionOver(world).start()
    expect(world.opening?.presence()).toBeNull()
  })

  it('says goodbye with what it was announcing when it stops', async () => {
    const world = newWorld()
    const session = sessionOver(world)
    await session.start()
    await session.stop()
    expect(world.goodbyes).toEqual([{ name: 'Me', port: 4000 }])
    expect(world.events).toEqual([
      'listen',
      'announce',
      'query',
      'discovery closed',
      'listener closed'
    ])
    expect(session.isOnline()).toBe(false)
  })

  it('lists a peer it heard, and tells who asked', async () => {
    const world = newWorld()
    const session = sessionOver(world)
    const told: string[] = []
    session.onPeerSeen((fingerprint) => told.push(fingerprint))
    await session.start()
    const ana = 'ab'.repeat(16)
    const heard = { fp: ana, name: 'Ana', version: 2, port: 5000, ttl: 120 }
    world.opening?.onPeer({ ...heard, address: '192.168.1.9', source: '192.168.1.9' })
    expect(session.peers.rows()).toEqual([{ fp: ana, name: 'Ana', version: 2 }])
    expect(told).toEqual([ana])
    expect(world.changes).toBe(2)
  })

  it('opens nothing while sharing is off, and turns on when told to', async () => {
    const world = newWorld()
    const session = sessionOver(world, { ...SETTINGS, isEnabled: false })
    await session.start()
    expect(world.events).toEqual([])
    await session.apply(SETTINGS)
    expect(world.events).toEqual(['listen', 'announce', 'query'])
  })

  it('goes on with the next change after one that failed', async () => {
    const world = { ...newWorld(), isListenRefused: true }
    const session = sessionOver(world)
    await expect(session.start()).rejects.toThrow('EADDRINUSE')
    await session.apply({ ...SETTINGS, name: 'Renamed' })
    expect(session.settings().name).toBe('Renamed')
  })

  it('reopens on a new network, and waits for the next poll when it cannot', async () => {
    const world = newWorld()
    const session = sessionOver(world)
    await session.start()
    Object.assign(world, { addresses: ['10.0.0.7'], isListenRefused: true })
    await vi.advanceTimersByTimeAsync(5000)
    expect(world.events.slice(3)).toEqual(['discovery closed', 'listener closed', 'listen'])
  })
})
