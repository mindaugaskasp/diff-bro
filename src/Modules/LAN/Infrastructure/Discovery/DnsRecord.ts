export interface DnsRecord {
  readonly name: string
  readonly type: number
  readonly ttl: number
  // Where its bytes sit in the packet.
  readonly start: number
  readonly length: number
  readonly packet: Buffer
}
