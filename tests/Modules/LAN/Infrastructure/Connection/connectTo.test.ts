import { EventEmitter } from 'node:events'
import type * as Net from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SOCKET_LIMITS } from '../../../../../src/Modules/LAN/Infrastructure/Connection/socketLimits'

interface Dialled extends EventEmitter {
  destroyedWith?: Error
}

const world: { sockets: Dialled[] } = vi.hoisted(() => ({ sockets: [] }))

// A socket that connects or fails when the test says so.
function dial(): Dialled {
  const socket: Dialled = Object.assign(new EventEmitter(), {
    setTimeout: (): void => undefined,
    destroy: (fault: Error): void => {
      socket.destroyedWith = fault
      socket.emit('error', fault)
    }
  })
  world.sockets.push(socket)
  return socket
}

vi.mock('node:net', async (importOriginal) => {
  const real = await importOriginal<typeof Net>()
  return { ...real, connect: dial, default: { ...real, connect: dial } }
})

const { connectTo } =
  await import('../../../../../src/Modules/LAN/Infrastructure/Connection/connectTo')

const ENDPOINT = { address: '192.168.1.9', port: 5000 }
const idle = (): void => undefined

beforeEach(() => {
  vi.useFakeTimers()
  world.sockets.length = 0
})

afterEach(() => {
  vi.useRealTimers()
})

describe('connectTo', () => {
  it('gives up on an address that does not answer within five seconds', async () => {
    expect(SOCKET_LIMITS.connectMs).toBe(5000)
    const dialling = connectTo(ENDPOINT, { onFrame: idle })
    const refused = expect(dialling).rejects.toThrow('connect-timeout')
    vi.advanceTimersByTime(SOCKET_LIMITS.connectMs)
    await refused
    expect(world.sockets[0]?.destroyedWith?.message).toBe('connect-timeout')
  })

  it('stands the timeout down once it is connected', async () => {
    const dialling = connectTo(ENDPOINT, { onFrame: idle })
    world.sockets[0]?.emit('connect')
    await dialling
    vi.advanceTimersByTime(SOCKET_LIMITS.connectMs * 2)
    expect(world.sockets[0]?.destroyedWith).toBeUndefined()
  })

  it('stands the timeout down when the address refuses', async () => {
    const dialling = connectTo(ENDPOINT, { onFrame: idle })
    world.sockets[0]?.emit('error', new Error('refused'))
    await expect(dialling).rejects.toThrow('refused')
    expect(vi.getTimerCount()).toBe(0)
  })
})
