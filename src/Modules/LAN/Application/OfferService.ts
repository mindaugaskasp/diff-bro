import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { cleanFingerprints } from '../Domain/Delivery/cleanFingerprints'
import type { Delivery } from '../Domain/Delivery/Delivery'
import { type DeliveryReport, deliveryReport } from '../Domain/Delivery/deliveryReport'
import { FRAME_LIMITS } from '../Domain/Frame/frameLimits'
import { isValidEntry } from '../Domain/Offer/isValidEntry'
import type { Opened, OfferSummary } from '../Domain/Offer/Offer'
import { offerSummary } from '../Domain/Offer/offerSummary'
import { recipientsFor } from '../Domain/Delivery/recipientsFor'
import type { SharedEntry } from '../Domain/Offer/SharedEntry'
import { snippetEntry } from '../Domain/Offer/snippetEntry'
import type { TrustedKey } from '../Domain/Delivery/TrustedKey'
import { askPeer } from './askPeer'
import { openedOffer } from './openedOffer'
import type { FrameCrypto } from './Ports/FrameCrypto'
import type { Network } from './Ports/Network'
import type { OfferInbox } from './Ports/OfferInbox'
import type { Sharing } from './Ports/Sharing'

export interface OfferPorts {
  readonly sharing: Sharing
  readonly network: Network
  readonly inbox: OfferInbox
  readonly crypto: FrameCrypto
  readonly now: () => number
}

export interface SendRequest {
  readonly fps?: unknown
  readonly snippet?: unknown
  readonly diff?: unknown
}

export type SendFault = 'secret' | 'bad-request' | 'unknown-recipient' | 'too-large'

type Fields = Readonly<Record<string, unknown>>

const ACK_MS = 30_000

function fieldsOf(given: unknown): Fields | null {
  return typeof given === 'object' && given !== null ? { ...given } : null
}

// Sending to people already trusted, and what waits from them. A secret
// snippet is never sent: its promise is that its contents land nowhere readable.
export class OfferService {
  public constructor(private readonly ports: OfferPorts) {}

  public async send(request: SendRequest): Promise<Result<DeliveryReport, SendFault>> {
    const { sharing, crypto } = this.ports
    const fingerprints = cleanFingerprints(request.fps)
    const entry = this.entryToSend(request)
    if (!entry.ok) return entry
    const trusted = await sharing.trustedKeys()
    const recipients = fingerprints.length > 0 ? recipientsFor(fingerprints, trusted) : null
    if (!recipients) return err(fingerprints.length > 0 ? 'unknown-recipient' : 'bad-request')
    const identity = await sharing.identity()
    const body = crypto.bytesOf(sharing.sealedEntry(entry.value, identity, recipients))
    if (body.length > FRAME_LIMITS.sealed) return err('too-large')
    const header = { type: 'item', fp: identity.pub.fingerprint }
    const sending = recipients.map((recipient) => this.deliveryTo(recipient, header, body))
    return ok(deliveryReport(await Promise.all(sending), trusted))
  }

  // What can no longer be opened is let go of on the way.
  public async waiting(): Promise<OfferSummary[]> {
    const { sharing, inbox, now } = this.ports
    const summaries: OfferSummary[] = []
    for (const kept of inbox.offers()) {
      const opened = await openedOffer(sharing, kept)
      if (opened) summaries.push(offerSummary(kept, opened))
      else inbox.remove(kept.id, now())
    }
    return summaries.toSorted((first, second) => first.receivedAt - second.receivedAt)
  }

  // An item is opened once: it leaves the inbox whether or not it opened.
  public async open(id: string): Promise<Result<Opened, 'gone'>> {
    const { sharing, inbox, now } = this.ports
    const kept = inbox.offerAt(id)
    if (!kept) return err('gone')
    const opened = await openedOffer(sharing, kept)
    inbox.remove(id, now())
    return opened ? ok(opened) : err('gone')
  }

  public decline(id: unknown): void {
    this.ports.inbox.remove(id, this.ports.now())
  }

  public forgetFrom(fingerprint: string): void {
    this.ports.inbox.removeFrom(fingerprint, this.ports.now())
  }

  // A snippet goes by its id so its secrecy can be checked; a comparison as it is.
  private entryToSend({
    snippet,
    diff
  }: SendRequest): Result<SharedEntry, 'secret' | 'bad-request'> {
    const { sharing, now } = this.ports
    const asked = fieldsOf(snippet)
    if (asked && !this.isShareable(asked['id'])) return err('secret')
    const entry = asked ? snippetEntry(asked, now()) : { ...fieldsOf(diff), kind: 'diff' }
    const isSendable = isValidEntry(entry) && sharing.ttlFault(entry) === null
    return isSendable ? ok(entry) : err('bad-request')
  }

  private isShareable(snippetId: unknown): boolean {
    return typeof snippetId === 'string' && !this.ports.sharing.isSecretSnippet(snippetId)
  }

  private async deliveryTo(
    ...[recipient, header, body]: [TrustedKey, { type: string; fp: string }, Uint8Array]
  ): Promise<{ fp: string } & Delivery> {
    const { network, crypto } = this.ports
    const fingerprint = recipient.fingerprint
    const answer = await askPeer(network, { fingerprint, header, body, timeoutMs: ACK_MS })
    if (typeof answer === 'string') return { fp: fingerprint, isOk: false, reason: answer }
    const sentTo = { signKey: recipient.sign, digest: crypto.digestOf(body) }
    return { fp: fingerprint, ...crypto.deliveryOf(answer.header, sentTo) }
  }
}
