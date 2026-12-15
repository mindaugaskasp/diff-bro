import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startLan } from '../../../src/Modules/LAN/index'
import type { LanPorts } from '../../../src/Modules/LAN/Infrastructure/Runtime/LanPorts'
import { removeFolder, temporaryFolder } from '../Sharing/Infrastructure/temporaryFolder'
import { ANA, newKeys, newWorld } from './fakes'
import {
  type PortsSeen,
  type SocketsSeen,
  lanPortsOver,
  newPortsSeen,
  newSocketsSeen
} from './standIns'

const NOT_AN_ERROR: unknown = 'odd'
const own = newKeys()

interface Started {
  readonly ports: LanPorts
  readonly seen: { ports: PortsSeen; sockets: SocketsSeen }
  readonly lock: { isLocked: boolean }
}

let folder = ''

beforeEach(() => {
  folder = temporaryFolder()
})

afterEach(() => {
  vi.useRealTimers()
  removeFolder(folder)
})

function portsFor(changes: Partial<LanPorts['sharing']> = {}): Started {
  const seen = { ports: newPortsSeen(), sockets: newSocketsSeen() }
  const lock = { isLocked: false }
  const world = newWorld([{ fingerprint: ANA, label: 'Ana' }])
  const ports = lanPortsOver(folder, { world, own }, seen)
  const fakeSharing = ports.sharing
  const sharing: LanPorts['sharing'] = {
    ...ports.sharing,
    trustedKeys: () =>
      lock.isLocked ? Promise.reject(new Error('locked')) : fakeSharing.trustedKeys(),
    ...changes
  }
  return { ports: { ...ports, sharing }, seen, lock }
}

const heardAna = {
  fp: ANA,
  name: 'Ana',
  version: 2,
  port: 5000,
  ttl: 120,
  address: '192.168.1.9',
  source: '192.168.1.9'
}

describe('startLan', () => {
  it('opens nothing before it starts, and closes what it opened when it stops', async () => {
    const { ports, seen } = portsFor()
    const lan = startLan(ports)
    await lan.stop()
    expect(seen.sockets.closes).toBe(0)
    lan.start()
    await vi.waitFor(() => {
      expect(seen.sockets.listens).toBe(1)
    })
    await lan.stop()
    expect(seen.sockets.closes).toBe(1)
  })

  it('reports a start that failed, by its message or as it was thrown', async () => {
    const refused = portsFor({ identity: () => Promise.reject(new Error('locked')) })
    startLan(refused.ports).start()
    const odd = portsFor({
      identity: (): never => {
        throw NOT_AN_ERROR
      }
    })
    startLan(odd.ports).start()
    await vi.waitFor(() => {
      expect([...refused.seen.ports.faults, ...odd.seen.ports.faults]).toEqual(['locked', 'odd'])
    })
  })

  it('tells every window a moment after a change, and stays quiet while trust cannot be read', async () => {
    vi.useFakeTimers()
    const { ports, seen, lock } = portsFor()
    startLan(ports).start()
    await vi.waitFor(() => {
      expect(seen.sockets.opening).not.toBeNull()
    })
    seen.sockets.opening?.onPeer(heardAna)
    await vi.advanceTimersByTimeAsync(100)
    const changes = (): number => seen.ports.told.filter(([name]) => name === 'lan:changed').length
    const before = changes()
    expect(before).toBeGreaterThan(0)
    lock.isLocked = true
    seen.sockets.opening?.onPeer({ ...heardAna, name: 'Ana again' })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(changes()).toBe(before)
    expect(seen.ports.faults).toEqual([])
  })
})
