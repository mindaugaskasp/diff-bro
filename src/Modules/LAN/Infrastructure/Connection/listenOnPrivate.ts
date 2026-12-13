import { type Server, type Socket, createServer } from 'node:net'
import type { ConnectionHandlers } from '../../Application/Ports/Connection'
import type { Listener } from '../../Application/Ports/Sockets'
import { Admission } from '../../Domain/Throttle/Admission'
import { connectionOver } from './connectionOver'
import { isPrivateAddress } from '../PrivateAddress/isPrivateAddress'
import { SOCKET_LIMITS } from './socketLimits'

// A connection from an address that is not private is dropped before a byte is read.
function listenOne(
  address: string,
  port: number,
  onSocket: (socket: Socket) => void
): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer({ pauseOnConnect: true }, (socket) => {
      if (!isPrivateAddress(socket.remoteAddress)) {
        socket.destroy()
        return
      }
      onSocket(socket)
      socket.resume()
    })
    server.maxConnections = SOCKET_LIMITS.maxConnections
    server.once('error', reject)
    server.listen({ host: address, port, exclusive: true }, () => {
      resolve(server)
    })
  })
}

function portOf(server: Server): number {
  const bound = server.address()
  return typeof bound === 'object' && bound !== null ? bound.port : 0
}

function closedServer(server: Server): Promise<void> {
  return new Promise((done) => {
    server.close(() => {
      done()
    })
  })
}

// Takes a few connections from one address, and tells when each has gone.
function admitter(
  { onFrame, onClose, isAccepted }: ConnectionHandlers,
  sockets: Set<Socket>
): (socket: Socket) => void {
  const admission = new Admission()
  return (socket) => {
    const remote = socket.remoteAddress ?? ''
    if (!admission.isAdmitted(remote)) {
      socket.destroy()
      return
    }
    sockets.add(socket)
    const connection = connectionOver(socket, onFrame, isAccepted)
    socket.on('close', () => {
      admission.release(remote)
      sockets.delete(socket)
      onClose?.(connection)
    })
  }
}

// An address that cannot be bound is passed over; the rest share one port.
async function boundServers(
  addresses: readonly string[],
  onSocket: (socket: Socket) => void
): Promise<{ servers: Server[]; port: number }> {
  const servers: Server[] = []
  let port = 0
  for (const address of addresses) {
    try {
      const server = await listenOne(address, port, onSocket)
      port = portOf(server)
      servers.push(server)
    } catch {
      continue
    }
  }
  return { servers, port }
}

// One listener per private address, never 0.0.0.0.
export async function listenOnPrivate(
  addresses: readonly string[],
  handlers: ConnectionHandlers
): Promise<Listener> {
  const sockets = new Set<Socket>()
  const { servers, port } = await boundServers(addresses, admitter(handlers, sockets))
  return {
    port: servers.length > 0 ? port : null,
    close: (): Promise<unknown> => {
      for (const socket of sockets) socket.destroy()
      return Promise.all(servers.map(closedServer))
    }
  }
}
