import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { Header } from '../Domain/Frame/Header'
import { askPeer } from './askPeer'
import type { Connection, Frame } from './Ports/Connection'
import type { FrameCrypto } from './Ports/FrameCrypto'
import type { Network } from './Ports/Network'
import type { PendingNotices } from './Ports/PendingNotices'
import type { Sharing } from './Ports/Sharing'

export interface RevokePorts {
  readonly sharing: Sharing
  readonly network: Network
  readonly pending: PendingNotices
  readonly crypto: FrameCrypto
  readonly forgetOffersFrom: (fingerprint: string) => void
  readonly onTrustChanged: () => void
  readonly tellWindows: (channel: 'lan:itemsChanged' | 'lan:revoked', told: unknown) => void
  readonly now: () => number
}

type Fields = Readonly<Record<string, unknown>>

const ACK_MS = 10_000

// Ending the trust in someone, and telling them. The notice counts as
// delivered only when they signed for it, and is kept for when they are next
// seen otherwise.
export class RevokeService {
  public constructor(private readonly ports: RevokePorts) {}

  public async stopSharing(
    fingerprint: string
  ): Promise<Result<{ name: string }, 'unknown-recipient'>> {
    const { sharing, crypto, pending, now } = this.ports
    const person = (await sharing.trustedKeys()).find((known) => known.fingerprint === fingerprint)
    if (!person) return err('unknown-recipient')
    const { priv, pub } = await sharing.identity()
    const signed = crypto.signRevoke({
      priv,
      fp: pub.fingerprint,
      recipient: fingerprint,
      when: now()
    })
    // Kept with the key to check the answer by: the trust itself is gone by then.
    const notice = { ...signed, signKey: person.sign }
    await sharing.removeTrusted(fingerprint)
    this.ports.forgetOffersFrom(fingerprint)
    if (!(await this.isDelivered(fingerprint, notice))) pending.keep(fingerprint, notice, now())
    this.ports.onTrustChanged()
    this.ports.tellWindows('lan:itemsChanged', null)
    return ok({ name: person.label })
  }

  public async receive({ header }: Frame, connection: Connection): Promise<void> {
    const { sharing, crypto, now } = this.ports
    // Who is trusted is read as the notice arrives, not after anything else.
    const [trusted, { priv, pub }] = await Promise.all([sharing.trustedKeys(), sharing.identity()])
    const known = { trusted, ownFp: pub.fingerprint, now: now() }
    const told = crypto.revokerOf(header, known)
    if (told)
      connection.send({ type: 'revoke-ack', sig: crypto.signAck(priv, this.ackedOf(header)) })
    connection.close()
    if (told) this.ports.tellWindows('lan:revoked', told)
  }

  // A notice that could not be delivered goes out again when its recipient is seen.
  public async redeliver(fingerprint: string): Promise<void> {
    const { pending, now } = this.ports
    const notice = pending.take(fingerprint, now())
    if (!notice || (await this.isDelivered(fingerprint, notice))) return
    pending.keep(fingerprint, notice, now())
  }

  private ackedOf(notice: Fields): { kind: string; digest: string; isOk: boolean } {
    const digest = this.ports.crypto.digestOfText(String(notice['sig']))
    return { kind: 'revoke', digest, isOk: true }
  }

  private async isDelivered(fingerprint: string, notice: Fields): Promise<boolean> {
    const { network, crypto } = this.ports
    const { signKey, ...frame } = notice
    const header: Header = { ...frame, type: 'revoke' }
    const answer = await askPeer(network, { fingerprint, header, timeoutMs: ACK_MS })
    if (typeof answer === 'string' || answer.header.type !== 'revoke-ack') return false
    return crypto.isAckValid(signKey, this.ackedOf(notice), answer.header['sig'])
  }
}
