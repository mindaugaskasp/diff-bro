import { networkInterfaces } from 'node:os'
import type { Sockets } from '../Application/Ports/Sockets'
import { ipv4AddressesOf } from './ipv4AddressesOf'
import { listenOnPrivate } from './listenOnPrivate'
import { privateInterfaceAddresses } from './privateInterfaceAddresses'
import { sessionDiscovery } from './sessionDiscovery'

// The only sockets the app opens: one TCP listener and one multicast socket,
// both on this machine's private IPv4 addresses.
export function platformSockets(selfFp: string): Sockets {
  return {
    interfaceAddresses: () => ipv4AddressesOf(privateInterfaceAddresses(networkInterfaces())),
    listen: listenOnPrivate,
    discover: sessionDiscovery(selfFp)
  }
}
