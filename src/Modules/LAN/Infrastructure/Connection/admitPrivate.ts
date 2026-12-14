import { isPrivateAddress } from '../PrivateAddress/isPrivateAddress'

interface PausedSocket {
  readonly remoteAddress?: string | undefined
  readonly destroy: () => void
  readonly resume: () => void
}

// A connection from an address that is not private is dropped before a byte is read.
export function admitPrivate<TSocket extends PausedSocket>(
  socket: TSocket,
  onSocket: (socket: TSocket, remote: string) => void
): void {
  const remote = socket.remoteAddress
  if (remote === undefined || !isPrivateAddress(remote)) {
    socket.destroy()
    return
  }
  onSocket(socket, remote)
  socket.resume()
}
