import type { OfferSummary } from '../Domain/Offer/Offer'
import { offerSummary } from '../Domain/Offer/offerSummary'
import type { RateLimit } from '../Domain/Throttle/RateLimit'
import { openedOffer } from './openedOffer'
import type { Connection, Frame } from './Ports/Connection'
import type { FrameCrypto } from './Ports/FrameCrypto'
import type { OfferInbox } from './Ports/OfferInbox'
import type { Sharing } from './Ports/Sharing'
import type { TrustedSendersService } from './TrustedSendersService'

export interface ReceiverPorts {
  readonly sharing: Sharing
  readonly senders: TrustedSendersService
  readonly inbox: OfferInbox
  readonly crypto: FrameCrypto
  readonly notify: (summary: OfferSummary) => void
  // A few a minute per sender, and more per address.
  readonly senderLimit: RateLimit
  readonly remoteLimit: RateLimit
  readonly now: () => number
}

// What arrives from someone trusted. A refusal is signed too, so the sender
// can tell it from a hijacked address. A header naming a sender is no proof:
// charging that sender's allowance before the signature is checked would let
// anyone silence them.
export class OfferReceiverService {
  public constructor(private readonly ports: ReceiverPorts) {}

  public async receive({ header, body }: Frame, connection: Connection): Promise<void> {
    const { remoteLimit, senders, now } = this.ports
    const fromFp = String(header['fp'])
    const isAllowed = remoteLimit.isAllowed(connection.remote ?? '', now())
    if (!isAllowed || !body || !senders.isTrusted(fromFp)) {
      connection.destroy()
      return
    }
    const refusal = await this.refusalOf(body, fromFp)
    await this.reply(connection, body, refusal)
  }

  // Keeps what arrived and tells every window, or says why it was not kept.
  private async refusalOf(body: Uint8Array, fromFp: string): Promise<string | null> {
    const { sharing, crypto, inbox, senderLimit, now, notify } = this.ports
    const sealed = crypto.parsedBody(body)
    if (sealed === null) return 'bad-item'
    const opened = await openedOffer(sharing, { sealed, fromFp })
    if (!opened) return 'bad-item'
    if (!senderLimit.isAllowed(fromFp, now())) return 'rate-limited'
    const receivedAt = now()
    const kept = inbox.keep({ sealed, fromFp, now: receivedAt, expiresAt: opened.entry.expiresAt })
    if ('refusal' in kept) return kept.refusal
    queueMicrotask(() => {
      notify(offerSummary({ id: kept.id, receivedAt }, opened))
    })
    return null
  }

  private async reply(
    connection: Connection,
    body: Uint8Array,
    refusal: string | null
  ): Promise<void> {
    const { sharing, crypto } = this.ports
    const { priv } = await sharing.identity()
    const digest = crypto.digestOf(body)
    const isOk = refusal === null
    const reason = refusal ?? undefined
    const sig = crypto.signAck(priv, { kind: 'item', digest, isOk, reason })
    connection.send({ type: 'item-ack', ['ok']: isOk, ...(isOk ? {} : { reason }), sig })
    connection.close()
  }
}
