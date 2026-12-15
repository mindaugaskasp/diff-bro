import { dnsBytes } from './dnsBytes'
import { MDNS } from './mdns'

const { uint16, dnsName } = dnsBytes

// One question: who offers the service.
export function encodeQuery(): Buffer {
  const header = [0, 0, 1, 0, 0, 0].map(uint16)
  return Buffer.concat([
    ...header,
    dnsName(MDNS.service),
    uint16(MDNS.pointer),
    uint16(MDNS.classIn)
  ])
}
