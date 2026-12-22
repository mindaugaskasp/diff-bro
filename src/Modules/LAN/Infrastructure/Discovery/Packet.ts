import type { DnsRecord } from './DnsRecord'

export interface Packet {
  readonly isResponse: boolean
  readonly questions: readonly { readonly name: string; readonly type: number }[]
  readonly records: readonly DnsRecord[]
}
