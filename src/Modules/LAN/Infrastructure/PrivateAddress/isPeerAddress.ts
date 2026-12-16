import { isIPv4 } from 'node:net'
import { isPrivateAddress } from './isPrivateAddress'

function isLoopback(address: string): boolean {
  const bare = address.toLowerCase().replace(/^::ffff:/, '')
  return bare === '::1' || (isIPv4(bare) && bare.startsWith('127.'))
}

// Where another machine can be: private, and not the loopback, where any program
// on this one could pose as a peer.
export function isPeerAddress(address: unknown): boolean {
  return isPrivateAddress(address) && !isLoopback(String(address))
}
