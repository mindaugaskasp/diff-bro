import { isIPv4 } from 'node:net'
import type { InterfaceTable } from './privateInterfaceAddresses'

const ipv4Number = (address: string): number =>
  address.split('.').reduce((sum, part) => (sum << 8) + Number(part), 0) >>> 0

// Whether the remote is on the subnet of the interface the connection came in
// on: a peer is on this network, never routed in from another.
export function isOnLink(
  remote: string,
  local: string | undefined,
  table: InterfaceTable
): boolean {
  const entries = Object.values(table ?? {}).flatMap((listed) => listed ?? [])
  const bound = entries.find((entry) => entry.address === local)
  if (bound?.netmask === undefined || !isIPv4(remote) || !isIPv4(bound.address)) return false
  const mask = ipv4Number(bound.netmask)
  return (ipv4Number(remote) & mask) >>> 0 === (ipv4Number(bound.address) & mask) >>> 0
}
