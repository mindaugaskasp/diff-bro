import { connect } from 'node:net'
import type { Connection } from '../../Application/Ports/Connection'
import { connectionOver } from './connectionOver'
import { isPrivateAddress } from '../PrivateAddress/isPrivateAddress'
import type { ConnectionHandlers } from '../../Application/Ports/ConnectionHandlers'
import type { Endpoint } from '../../Domain/Peer/Endpoint'

// An address that is not private is refused without being tried.
export function connectTo(
  { address, port }: Endpoint,
  { onFrame, onClose }: ConnectionHandlers
): Promise<Connection> {
  return new Promise((resolve, reject) => {
    if (!isPrivateAddress(address)) {
      reject(new Error('not-private'))
      return
    }
    const socket = connect({ host: address, port })
    socket.once('connect', () => {
      const connection = connectionOver(socket, onFrame)
      socket.on('close', () => onClose?.(connection))
      resolve(connection)
    })
    socket.once('error', reject)
  })
}
