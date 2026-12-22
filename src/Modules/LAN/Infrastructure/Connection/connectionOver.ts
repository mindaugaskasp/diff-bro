import type { Connection } from '../../Application/Ports/Connection'
import { encodeFrame } from './encodeFrame'
import { frameReader } from './frameReader'
import { SOCKET_LIMITS } from './socketLimits'
import type { ConnectionHandlers } from '../../Application/Ports/ConnectionHandlers'

// A socket, as much of one as a connection uses.
export interface RawSocket {
  readonly remoteAddress?: string | undefined
  setTimeout(delayMs: number, onIdle: () => void): void
  on(event: string, listener: (payload: Buffer) => void): unknown
  ['write'](bytes: Buffer): unknown
  end(): unknown
  destroy(): unknown
}

// One frame has a fixed time to arrive whole, from its first byte.
function frameDeadline(onExpired: () => void): { start: () => void; clear: () => void } {
  const held: { timer: ReturnType<typeof setTimeout> | null } = { timer: null }
  return {
    start: (): void => {
      held.timer ??= setTimeout(onExpired, SOCKET_LIMITS.frameDeadlineMs)
    },
    clear: (): void => {
      if (held.timer) clearTimeout(held.timer)
      held.timer = null
    }
  }
}

// Frames over one socket. Bytes that are no frame, a frame nobody accepts, a
// frame that takes too long and a fault in what handles it all drop the socket.
export function connectionOver(
  socket: RawSocket,
  onFrame: ConnectionHandlers['onFrame'],
  isAccepted?: ConnectionHandlers['isAccepted']
): Connection {
  const reader = frameReader(isAccepted)
  const connection: Connection = {
    remote: socket.remoteAddress,
    send: (header, body) => void socket.write(encodeFrame(header, body)),
    close: () => void socket.end(),
    destroy: () => void socket.destroy()
  }
  const deadline = frameDeadline(() => socket.destroy())
  socket.setTimeout(SOCKET_LIMITS.idleMs, () => socket.destroy())
  socket.on('data', (chunk) => {
    deadline.start()
    try {
      for (const frame of reader.push(chunk)) onFrame(frame, connection)
      if (!reader.isMidFrame()) deadline.clear()
    } catch {
      socket.destroy()
    }
  })
  socket.on('error', () => socket.destroy())
  socket.on('close', deadline.clear)
  return connection
}
