import { isPrivateAddress } from '../PrivateAddress/isPrivateAddress'

// A router relaying mDNS between subnets replaces a packet's source with its
// own address, so a peer is reached at the private address it named, if any.
export function reachableAt(named: unknown, source: string): string {
  return typeof named === 'string' && named !== '' && isPrivateAddress(named) ? named : source
}
