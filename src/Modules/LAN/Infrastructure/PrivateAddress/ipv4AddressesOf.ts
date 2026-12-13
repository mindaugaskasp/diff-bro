import type { InterfaceAddress } from './privateInterfaceAddresses'

// The listener and the multicast group are IPv4 only.
export function ipv4AddressesOf(
  found: readonly Pick<InterfaceAddress, 'address' | 'family'>[]
): string[] {
  return found
    .filter(({ family }) => family === 'IPv4' || family === 4)
    .map(({ address }) => address)
}
