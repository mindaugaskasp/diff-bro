import { isOnLink } from '../PrivateAddress/isOnLink'
import { isPrivateAddress } from '../PrivateAddress/isPrivateAddress'
import type { InterfaceTable } from '../PrivateAddress/privateInterfaceAddresses'

interface PausedSocket {
  readonly remoteAddress?: string | undefined
  readonly localAddress?: string | undefined
  readonly destroy: () => void
  readonly resume: () => void
}

// A connection from an address that is not private, or not on the subnet it
// came in on, is dropped before a byte is read.
export function admitPrivate<TSocket extends PausedSocket>(
  socket: TSocket,
  onSocket: (socket: TSocket, remote: string) => void,
  interfaces: () => InterfaceTable
): void {
  const remote = socket.remoteAddress
  const isPeer = remote !== undefined && isPrivateAddress(remote)
  if (!isPeer || !isOnLink(remote, socket.localAddress, interfaces())) {
    socket.destroy()
    return
  }
  onSocket(socket, remote)
  socket.resume()
}
