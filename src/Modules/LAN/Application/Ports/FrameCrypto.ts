import type { Delivery } from '../../Domain/Delivery/Delivery'
import type { TrustedKey } from '../../Domain/Delivery/TrustedKey'

interface Acked {
  readonly kind: string
  readonly digest: string
  readonly isOk: boolean
  readonly reason?: string | undefined
}

type Fields = Readonly<Record<string, unknown>>

// What is signed and checked on the wire. Delivery counts only when the
// recipient signed for exactly what was sent: anyone can answer on an address.
export interface FrameCrypto {
  bytesOf(sealed: unknown): Uint8Array
  // Null for bytes that are not JSON.
  parsedBody(body: Uint8Array): unknown
  digestOf(bytes: Uint8Array): string
  // The digest of a notice's own signature: what its acknowledgement signs for.
  digestOfText(text: string): string
  signAck(priv: { readonly sign: string }, acked: Acked): string
  isAckValid(signKey: unknown, acked: Acked, signature: unknown): boolean
  deliveryOf(header: unknown, sentTo: { signKey: unknown; digest: string }): Delivery
  signRevoke(signing: {
    priv: { sign: string }
    fp: string
    recipient: string
    when: number
  }): Fields
  revokerOf(
    notice: unknown,
    known: { trusted: readonly TrustedKey[]; ownFp: string; now: number }
  ): { fp: string; name: string } | null
}
