import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type Seen,
  type Session,
  type Settings,
  announce,
  arrive,
  closeConnection,
  isAccepted,
  openSession,
  resetWorld,
  world
} from './sessionSubject'

const SELF = 'ff'.repeat(16)
const ANA = 'ab'.repeat(16)
const SHARING: Settings = { isEnabled: true, isVisible: true, name: 'Me' }
const OFF: Settings = { ...SHARING, isEnabled: false }
const HIDDEN: Settings = { ...SHARING, isVisible: false }

const clock = { now: 0 }
const session = (settings: Settings = SHARING): Session =>
  openSession(settings, SELF, () => clock.now)
const seen = (changes: Partial<Seen> = {}): Seen => ({
  fp: ANA,
  name: 'Ana',
  port: 5000,
  version: 2,
  ttl: 120,
  address: '192.168.1.9',
  source: '192.168.1.9',
  ...changes
})
const connection = (): { destroys: number; destroy: () => void } => {
  const made = {
    destroys: 0,
    destroy: (): void => {
      made.destroys += 1
    }
  }
  return made
}

const idle = (): void => undefined

// A listener that opens only once it is released.
function heldGate(): { gate: Promise<void>; release: () => void } {
  const held = { open: idle }
  const gate = new Promise<void>((resolve) => {
    held.open = resolve
  })
  return {
    gate,
    release: (): void => {
      held.open()
    }
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  resetWorld()
  clock.now = 0
})

afterEach(() => {
  vi.useRealTimers()
})

describe('sharing that is off', () => {
  it('opens nothing when it starts', async () => {
    const lan = session(OFF)
    await lan.start()
    expect(world.events).toEqual([])
    expect(lan.isOnline()).toBe(false)
    expect(lan.changes()).toBe(0)
    await vi.advanceTimersByTimeAsync(120_000)
    expect(world.events).toEqual([])
  })

  it('closes both sockets when it is turned off, after saying goodbye', async () => {
    const lan = session()
    await lan.start()
    world.events.length = 0
    world.told.length = 0
    await lan.apply(OFF)
    expect(world.events).toEqual(['send', 'discovery closed', 'listener closed'])
    expect(world.told).toEqual([{ via: '192.168.1.5', name: 'Me', port: 4000, ttl: 0 }])
    expect(lan.isOnline()).toBe(false)
    expect(lan.settings().isEnabled).toBe(false)
    expect(lan.peers()).toEqual([])
    await vi.advanceTimersByTimeAsync(120_000)
    expect(world.events).toHaveLength(3)
  })

  // Opening awaits; a quick off must not run while the sockets are still opening.
  it('closes both sockets even when the off lands while they are still opening', async () => {
    const { gate, release } = heldGate()
    world.listenGate = gate
    const lan = session()
    const started = lan.start()
    const stopped = lan.apply(OFF)
    release()
    await Promise.all([started, stopped])
    expect(world.events).toEqual([
      'listen',
      'discover',
      'announce',
      'query',
      'send',
      'discovery closed',
      'listener closed'
    ])
    expect(lan.isOnline()).toBe(false)
  })

  it('still closes the listener when the multicast socket fails to close', async () => {
    world.doesCloseFail = true
    const lan = session()
    await lan.start()
    await lan.apply(OFF).catch(() => undefined)
    expect(world.events.at(-1)).toBe('listener closed')
  })

  it('says nothing on the way out while it was hidden', async () => {
    const lan = session(HIDDEN)
    await lan.start()
    world.told.length = 0
    await lan.stop()
    expect(world.told).toEqual([null])
    expect(world.events.slice(-2)).toEqual(['discovery closed', 'listener closed'])
  })
})

describe('sharing that is on', () => {
  it('listens on the private IPv4 addresses, announces itself and asks who is there', async () => {
    world.interfaces = [
      { address: '192.168.1.5', family: 'IPv4' },
      { address: 'fe80::1', family: 'IPv6' },
      { address: '10.0.0.7', family: 4 },
      { address: 'fd00::7', family: 6 }
    ]
    const lan = session()
    await lan.start()
    expect(world.listenedOn).toEqual([['192.168.1.5', '10.0.0.7']])
    expect(world.events).toEqual(['listen', 'discover', 'announce', 'query'])
    expect(world.told).toEqual([
      { via: '192.168.1.5', name: 'Me', port: 4000, ttl: 120 },
      { via: '10.0.0.7', name: 'Me', port: 4000, ttl: 120 }
    ])
    expect(lan.isOnline()).toBe(true)
    expect(lan.changes()).toBe(1)
  })

  it('opens once, however often it is started', async () => {
    const lan = session()
    await lan.start()
    await lan.start()
    expect(world.listenedOn).toHaveLength(1)
  })

  it('is offline, with nothing open, on a machine with no private address', async () => {
    world.interfaces = []
    const lan = session()
    await lan.start()
    expect(world.events).toEqual([])
    expect(lan.isOnline()).toBe(false)
  })

  it('goes on listening when the multicast socket cannot open', async () => {
    world.canDiscover = false
    const lan = session()
    await lan.start()
    expect(world.events).toEqual(['listen', 'discover'])
    expect(lan.isOnline()).toBe(true)
    await lan.stop()
    expect(world.events.at(-1)).toBe('listener closed')
  })

  it('announces nothing while hidden, or while no port could be bound', async () => {
    const hidden = session(HIDDEN)
    await hidden.start()
    expect(world.told).toEqual([null])
    resetWorld()
    world.port = null
    await session().start()
    expect(world.told).toEqual([null])
  })

  it('announces itself again every minute', async () => {
    await session().start()
    world.events.length = 0
    await vi.advanceTimersByTimeAsync(59_999)
    expect(world.events).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(world.events).toEqual(['announce'])
  })

  it('re-opens on the new addresses when the interfaces change', async () => {
    const lan = session()
    await lan.start()
    world.interfaces = [{ address: '10.0.0.7', family: 'IPv4' }]
    await vi.advanceTimersByTimeAsync(5000)
    expect(world.listenedOn).toEqual([['192.168.1.5'], ['10.0.0.7']])
    expect(world.events.filter((event) => event.endsWith('closed'))).toEqual([
      'discovery closed',
      'listener closed'
    ])
    expect(lan.changes()).toBe(2)
    await vi.advanceTimersByTimeAsync(5000)
    expect(world.listenedOn).toHaveLength(2)
  })

  it('comes online when an interface appears, and goes offline when the last one goes', async () => {
    world.interfaces = []
    const lan = session()
    await lan.start()
    world.interfaces = [{ address: '192.168.1.5', family: 'IPv4' }]
    await vi.advanceTimersByTimeAsync(5000)
    expect(lan.isOnline()).toBe(true)
    world.interfaces = []
    await vi.advanceTimersByTimeAsync(5000)
    expect(lan.isOnline()).toBe(false)
    expect(world.events.at(-1)).toBe('listener closed')
  })
})

describe('a change of settings', () => {
  it('turns sharing on', async () => {
    const lan = session(OFF)
    await lan.start()
    await lan.apply(SHARING)
    expect(world.events).toEqual(['listen', 'discover', 'announce', 'query'])
    expect(lan.settings()).toEqual(SHARING)
  })

  it('says goodbye under the name it had when it hides', async () => {
    const lan = session()
    await lan.start()
    world.told.length = 0
    await lan.apply({ ...HIDDEN, name: 'Renamed' })
    expect(world.told).toEqual([{ via: '192.168.1.5', name: 'Me', port: 4000, ttl: 0 }])
    expect(lan.settings()).toEqual({ ...HIDDEN, name: 'Renamed' })
  })

  it('announces again when it shows itself, or is renamed', async () => {
    const lan = session(HIDDEN)
    await lan.start()
    world.told.length = 0
    await lan.apply(SHARING)
    await lan.apply({ ...SHARING, name: 'Renamed' })
    expect(world.told).toEqual([
      { via: '192.168.1.5', name: 'Me', port: 4000, ttl: 120 },
      { via: '192.168.1.5', name: 'Renamed', port: 4000, ttl: 120 }
    ])
  })

  it('sends nothing when neither the name nor the visibility changed', async () => {
    const lan = session()
    await lan.start()
    world.events.length = 0
    const before = lan.changes()
    await lan.apply({ ...SHARING })
    expect(world.events).toEqual([])
    expect(lan.changes()).toBe(before + 1)
  })
})

describe('a frame that arrives', () => {
  it('goes to what answers its type, and drops a sender nobody answers', async () => {
    const lan = session()
    await lan.start()
    const got: unknown[][] = []
    lan.on('item', (frame, from) => got.push([frame, from]))
    const sender = connection()
    const frame = { header: { type: 'item' }, body: null }
    arrive(frame, sender)
    expect(got).toEqual([[frame, sender]])
    expect(sender.destroys).toBe(0)
    arrive({ header: { type: 'revoke' }, body: null }, sender)
    arrive({ header: { type: 'constructor' }, body: null }, sender)
    expect(sender.destroys).toBe(2)
  })

  it('is accepted unless what checks its type says no', async () => {
    const lan = session()
    await lan.start()
    expect(isAccepted({ type: 'item', fp: ANA })).toBe(true)
    lan.accept('item', (header) => header['fp'] === ANA)
    expect(isAccepted({ type: 'item', fp: ANA })).toBe(true)
    expect(isAccepted({ type: 'item', fp: SELF })).toBe(false)
    expect(isAccepted({ type: 'revoke' })).toBe(true)
  })

  it('tells everyone who asked when a connection closes', async () => {
    const lan = session()
    await lan.start()
    const closed: unknown[] = []
    lan.onClosed((from) => closed.push(['first', from]))
    lan.onClosed((from) => closed.push(['second', from]))
    const sender = connection()
    closeConnection(sender)
    expect(closed).toEqual([
      ['first', sender],
      ['second', sender]
    ])
  })
})

describe('a peer that is seen', () => {
  it('is listed, reachable, logged and told of, once', async () => {
    const lan = session()
    await lan.start()
    const told: string[] = []
    lan.onPeerSeen((fingerprint) => told.push(fingerprint))
    announce(seen({ addr: '192.168.1.9' }))
    announce(seen({ addr: '192.168.1.9' }))
    expect(lan.peers()).toEqual([{ fp: ANA, name: 'Ana', version: 2 }])
    expect(lan.endpointOf(ANA)).toEqual({ address: '192.168.1.9', port: 5000 })
    expect(told).toEqual([ANA])
    expect(lan.changes()).toBe(2)
    expect(lan.logLines()).toEqual([
      'peer abababab at 192.168.1.9:5000 (named 192.168.1.9, sent from 192.168.1.9)'
    ])
  })

  it('is logged with no named address when it named none', async () => {
    const lan = session()
    await lan.start()
    announce(seen({ source: '192.168.1.1' }))
    expect(lan.logLines()).toEqual([
      'peer abababab at 192.168.1.9:5000 (named none, sent from 192.168.1.1)'
    ])
  })

  it('is never this computer', async () => {
    const lan = session()
    await lan.start()
    announce(seen({ fp: SELF }))
    expect(lan.peers()).toEqual([])
    expect(lan.changes()).toBe(1)
  })

  it('is forgotten when its announcement runs out, and that is told', async () => {
    const lan = session()
    await lan.start()
    announce(seen({ ttl: 15 }))
    clock.now = 14_000
    await vi.advanceTimersByTimeAsync(10_000)
    expect(lan.peers()).toHaveLength(1)
    expect(lan.changes()).toBe(2)
    clock.now = 20_000
    await vi.advanceTimersByTimeAsync(10_000)
    expect(lan.peers()).toEqual([])
    expect(lan.changes()).toBe(3)
  })

  it('is unknown before sharing started, and after it stopped', async () => {
    const lan = session()
    expect(lan.endpointOf(ANA)).toBeNull()
    await lan.start()
    announce(seen())
    await lan.stop()
    expect(lan.endpointOf(ANA)).toBeNull()
    expect(lan.peers()).toEqual([])
  })
})
