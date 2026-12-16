import { EventEmitter } from 'node:events'
import { type Socket, connect } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  type Connection,
  FRAME_DEADLINE_MS,
  type Frame,
  IDLE_MS,
  type Listening,
  MAX_CONNECTIONS,
  type RawSocket,
  connectTo,
  connectionOver,
  listenOnPrivate
} from './socketSubject'
import { encodeFrame } from './subject'

const ANA = 'ab'.repeat(16)
const SEALED = { type: 'item', fp: ANA }
const ACK = { type: 'revoke-ack', sig: 'sig' }
const LOOPBACK = '127.0.0.1'

const open: Listening[] = []
const dialled: Socket[] = []

afterEach(async () => {
  vi.useRealTimers()
  for (const socket of dialled.splice(0)) socket.destroy()
  for (const server of open.splice(0)) await server.close()
})

async function listening(handlers: Parameters<typeof listenOnPrivate>[1]): Promise<number> {
  const server = await listenOnPrivate([LOOPBACK], handlers)
  open.push(server)
  if (server.port === null) throw new Error('the loopback could not be bound')
  return server.port
}

// A bare client, as anything on the network could be.
function dial(port: number): Promise<{ socket: Socket; closed: Promise<void> }> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: LOOPBACK, port })
    dialled.push(socket)
    const closed = new Promise<void>((done) => {
      socket.once('close', () => {
        done()
      })
    })
    socket.once('connect', () => {
      resolve({ socket, closed })
    })
    socket.once('error', reject)
  })
}

const idle = (): void => undefined
const until = (isTrue: () => boolean): Promise<void> =>
  vi.waitFor(() => {
    expect(isTrue()).toBe(true)
  })

describe('the listener', () => {
  it('binds nothing when there is nowhere private to bind', async () => {
    const none = await listenOnPrivate([], { onFrame: idle })
    expect(none.port).toBeNull()
    await none.close()
  })

  it('never binds the wildcard or an address that is not private', async () => {
    const none = await listenOnPrivate(['0.0.0.0', '::'], { onFrame: idle })
    expect(none.port).toBeNull()
    await none.close()
  })

  it('admits one address again as each of its connections closes', async () => {
    const frames: Frame[] = []
    const gone: Connection[] = []
    const port = await listening({
      onFrame: (frame) => frames.push(frame),
      onClose: (connection) => gone.push(connection)
    })
    for (let round = 1; round <= 5; round += 1) {
      const { socket, closed } = await dial(port)
      socket.write(encodeFrame(ACK))
      await until(() => frames.length === round)
      socket.destroy()
      await closed
      await until(() => gone.length === round)
    }
  })

  // An address this machine does not hold cannot be bound, and is passed over.
  it('passes over an address it cannot bind, and keeps one port for the rest', async () => {
    const server = await listenOnPrivate(['10.255.255.254', LOOPBACK], { onFrame: idle })
    open.push(server)
    expect(server.port).toBeGreaterThan(0)
    const { socket } = await dial(server.port ?? 0)
    expect(socket.remoteAddress).toBe(LOOPBACK)
  })

  it('carries frames both ways, and names where each came from', async () => {
    const got: Frame[] = []
    const port = await listening({
      onFrame: (frame, connection) => {
        got.push(frame)
        expect(connection.remote).toBe(LOOPBACK)
        connection.send(ACK)
      }
    })
    const answers: Frame[] = []
    const client = await connectTo(
      { address: LOOPBACK, port },
      { onFrame: (frame) => answers.push(frame) }
    )
    client.send(SEALED, Buffer.from('sealed'))
    await until(() => answers.length === 1)
    expect(got).toEqual([{ header: SEALED, body: Buffer.from('sealed') }])
    expect(answers).toEqual([{ header: ACK, body: null }])
    client.close()
  })

  it('drops a sender whose frame nobody accepts, before the body is in', async () => {
    const got: Frame[] = []
    const port = await listening({ onFrame: (frame) => got.push(frame), isAccepted: () => false })
    const { socket, closed } = await dial(port)
    socket.write(encodeFrame(SEALED, Buffer.alloc(1000)).subarray(0, 70))
    await closed
    expect(got).toEqual([])
  })

  it.each([
    ['bytes that are no frame', Buffer.from('GET / HTTP/1.1\r\n\r\n')],
    ['a header longer than the cap', Buffer.from([0x7f, 0xff, 0xff, 0xff])],
    [
      'a header that is not one',
      Buffer.concat([Buffer.from([0, 0, 0, 2]), Buffer.from('{}'), Buffer.alloc(4)])
    ]
  ])('drops a sender of %s', async (_name, bytes) => {
    const closedConnections: Connection[] = []
    const port = await listening({
      onFrame: idle,
      onClose: (connection) => closedConnections.push(connection)
    })
    const { socket, closed } = await dial(port)
    socket.write(bytes)
    await closed
    await until(() => closedConnections.length === 1)
  })

  it('takes four connections from one address, and drops the fifth', async () => {
    const port = await listening({ onFrame: idle })
    const first = await Promise.all([dial(port), dial(port), dial(port), dial(port)])
    const fifth = await dial(port)
    await fifth.closed
    first[0].socket.destroy()
    await first[0].closed
    const frames: Frame[] = []
    const again = await connectTo(
      { address: LOOPBACK, port },
      { onFrame: (frame) => frames.push(frame) }
    )
    again.close()
    expect(MAX_CONNECTIONS).toBe(32)
  })

  it('drops everyone and frees its port when it closes', async () => {
    const closedConnections: Connection[] = []
    const frames: Frame[] = []
    const server = await listenOnPrivate([LOOPBACK], {
      onFrame: (frame) => frames.push(frame),
      onClose: (connection) => closedConnections.push(connection)
    })
    const port = server.port ?? 0
    const { socket, closed } = await dial(port)
    socket.write(encodeFrame(ACK))
    await until(() => frames.length === 1)
    await server.close()
    await closed
    await until(() => closedConnections.length === 1)
    await expect(dial(port)).rejects.toThrow()
  })
})

describe('connecting out', () => {
  it('refuses an address that is not private, without trying it', async () => {
    for (const address of ['8.8.8.8', 'example.com', '']) {
      await expect(connectTo({ address, port: 80 }, { onFrame: idle })).rejects.toThrow(
        'not-private'
      )
    }
  })

  it('fails when nothing listens there', async () => {
    const server = await listenOnPrivate([LOOPBACK], { onFrame: idle })
    const port = server.port ?? 0
    await server.close()
    await expect(connectTo({ address: LOOPBACK, port }, { onFrame: idle })).rejects.toThrow()
  })

  it('tells when the other end has gone', async () => {
    const port = await listening({
      onFrame: (_frame, connection) => {
        connection.destroy()
      }
    })
    const gone: Connection[] = []
    const client = await connectTo(
      { address: LOOPBACK, port },
      { onFrame: idle, onClose: (connection) => gone.push(connection) }
    )
    client.send(ACK)
    await until(() => gone.length === 1)
    expect(gone[0]).toBe(client)
  })
})

// A socket that records what a connection does to it.
interface FakeSocket extends RawSocket {
  readonly written: Buffer[]
  readonly seen: { idleMs: number; onIdle: () => void; destroys: number; ends: number }
  readonly emit: (event: string, payload?: unknown) => void
}

function fakeSocket(): FakeSocket {
  const emitter = new EventEmitter()
  const written: Buffer[] = []
  const seen = { idleMs: 0, onIdle: idle, destroys: 0, ends: 0 }
  return {
    remoteAddress: '192.168.1.66',
    written,
    seen,
    emit: (event, payload) => void emitter.emit(event, payload),
    on: (event, listener) => emitter.on(event, listener),
    setTimeout: (delayMs, onIdle): void => {
      Object.assign(seen, { idleMs: delayMs, onIdle })
    },
    ['write']: (bytes) => written.push(bytes),
    end: (): void => {
      seen.ends += 1
    },
    destroy: (): void => {
      seen.destroys += 1
    }
  }
}

describe('a connection', () => {
  it('writes frames, and ends or drops its socket when told to', () => {
    const socket = fakeSocket()
    const connection = connectionOver(socket, idle)
    connection.send(SEALED, Buffer.from('x'))
    expect(socket.written).toEqual([encodeFrame(SEALED, Buffer.from('x'))])
    expect(() => {
      connection.send({ type: 'nope' })
    }).toThrow('bad-frame')
    connection.close()
    connection.destroy()
    expect([socket.seen.ends, socket.seen.destroys]).toEqual([1, 1])
    expect(connection.remote).toBe('192.168.1.66')
  })

  it('is dropped after two and a half minutes of silence', () => {
    const socket = fakeSocket()
    connectionOver(socket, idle)
    expect(socket.seen.idleMs).toBe(IDLE_MS)
    expect(IDLE_MS).toBe(150_000)
    socket.seen.onIdle()
    expect(socket.seen.destroys).toBe(1)
  })

  // The idle timeout restarts on every byte, so a trickle would never hit it.
  it('is dropped when one frame takes over a minute, however steadily it trickles', () => {
    vi.useFakeTimers()
    const socket = fakeSocket()
    connectionOver(socket, idle)
    const slow = encodeFrame(SEALED, Buffer.alloc(100))
    for (let second = 0; second < 59; second += 1) {
      socket.emit('data', slow.subarray(second, second + 1))
      vi.advanceTimersByTime(1000)
    }
    expect(socket.seen.destroys).toBe(0)
    vi.advanceTimersByTime(1000)
    expect(socket.seen.destroys).toBe(1)
    expect(FRAME_DEADLINE_MS).toBe(60_000)
  })

  it('is left alone between frames, and after it has closed', () => {
    vi.useFakeTimers()
    const socket = fakeSocket()
    const frames: Frame[] = []
    connectionOver(socket, (frame) => frames.push(frame))
    socket.emit('data', encodeFrame(ACK))
    vi.advanceTimersByTime(FRAME_DEADLINE_MS * 2)
    expect(frames).toHaveLength(1)
    expect(socket.seen.destroys).toBe(0)
    socket.emit('data', encodeFrame(ACK).subarray(0, 3))
    socket.emit('close')
    vi.advanceTimersByTime(FRAME_DEADLINE_MS * 2)
    expect(socket.seen.destroys).toBe(0)
  })

  it('is dropped for bytes that are no frame, for a frame nobody accepts, and on an error', () => {
    const bad = fakeSocket()
    connectionOver(bad, idle)
    bad.emit('data', Buffer.from([0x7f, 0xff, 0xff, 0xff]))
    expect(bad.seen.destroys).toBe(1)
    const refused = fakeSocket()
    connectionOver(refused, idle, () => false)
    refused.emit('data', encodeFrame(ACK))
    expect(refused.seen.destroys).toBe(1)
    const failing = fakeSocket()
    connectionOver(failing, idle)
    failing.emit('error', new Error('ECONNRESET'))
    expect(failing.seen.destroys).toBe(1)
  })

  it('is dropped when what handles its frame throws', () => {
    const socket = fakeSocket()
    connectionOver(socket, () => {
      throw new Error('handler')
    })
    socket.emit('data', encodeFrame(ACK))
    expect(socket.seen.destroys).toBe(1)
  })
})
