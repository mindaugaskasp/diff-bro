import { type Server, type Socket, createServer } from 'node:net'
import type { ConnectionHandlers } from '../../Application/Ports/Connection'
import type { Listener } from '../../Application/Ports/Sockets'
import { Admission } from '../../Domain/Throttle/Admission'
import { boundPort } from './boundPort'
import { connectionOver } from './connectionOver'
import { isPrivateAddress } from '../PrivateAddress/isPrivateAddress'
import { SOCKET_LIMITS } from './socketLimits'

// A connection from an address that is not private is dropped before a byte is read.
function listenOne(
  address: string,
  port: number,
  onSocket: (socket: Socket, remote: string) => void
): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer({ pauseOnConnect: true }, (socket) => {
      const remote = socket.remoteAddress
      if (remote === undefined || !isPrivateAddress(remote)) {
        socket.destroy()
        return
      }
      onSocket(socket, remote)
      socket.resume()
    })
    server.maxConnections = SOCKET_LIMITS.maxConnections
    server.once('error', reject)
    server.listen({ host: address, port, exclusive: true }, () => {
      resolve(server)
    })
  })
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
): (socket: Socket, remote: string) => void {
  const admission = new Admission()
  return (socket, remote) => {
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
  onSocket: (socket: Socket, remote: string) => void
): Promise<{ servers: Server[]; port: number }> {
  const servers: Server[] = []
  let port = 0
  for (const address of addresses) {
    try {
      const server = await listenOne(address, port, onSocket)
      port = boundPort(server.address())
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
