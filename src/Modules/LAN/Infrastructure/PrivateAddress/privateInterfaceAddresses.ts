import { isPrivateAddress } from './isPrivateAddress'

type Entry = Readonly<Record<'internal', boolean>> & {
  readonly address: string
  readonly family: string | number
  readonly netmask?: string | undefined
  readonly scopeid?: number | undefined
}

// Node reports no interface flags, so a tunnel or a virtual network is known by
// its name: a VPN, a container bridge, a VM's host network, macOS Internet Sharing.
const VIRTUAL =
  /^(?:utun|tun|tap|wg|ppp|ipsec|tailscale|zt|docker|br-|veth|virbr|vmnet|vboxnet|bridge|vethernet)/i

export type InterfaceTable =
  Readonly<Record<string, readonly Entry[] | null | undefined>> | null | undefined

export interface InterfaceAddress {
  readonly address: string
  readonly family: string | number
  readonly name: string
  readonly scopeid?: number
}

function addressOf(name: string, { address, family, scopeid }: Entry): InterfaceAddress {
  return scopeid === undefined ? { address, family, name } : { address, family, name, scopeid }
}

// The addresses of this machine that sharing may bind to: private ones, on
// interfaces that are not the loopback, a tunnel or a virtual network.
export function privateInterfaceAddresses(table: InterfaceTable): InterfaceAddress[] {
  const physical = Object.entries(table ?? {}).filter(([name]) => !VIRTUAL.test(name))
  return physical.flatMap(([name, entries]) =>
    (entries ?? [])
      .filter((entry) => !entry.internal && isPrivateAddress(entry.address))
      .map((entry) => addressOf(name, entry))
  )
}
