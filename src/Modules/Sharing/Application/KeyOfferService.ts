import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { groupedFingerprint } from '../Domain/PublicKey/groupedFingerprint'
import { isAcceptedKeyFormat } from '../Domain/PublicKey/isAcceptedKeyFormat'
import { keyReadRefusal } from '../Domain/PublicKey/keyReadRefusal'
import type { PublicKey } from '../Domain/PublicKey/PublicKey'
import type { TrustedKey } from '../Domain/Trust/TrustedKey'
import type { ReadKey } from './Ports/ReadKey'
import type { OfferPorts } from './OfferPorts'
import type { Trusted } from './Trusted'

interface Offer {
  readonly key: ReadKey['key']
  readonly fingerprint: string
  readonly defaultLabel: string
  readonly vouchedBy: string | null
}

type Offered = Result<Offer, string>

const textOf = (given: unknown): string => (typeof given === 'string' ? given : '')

// The two public halves of whatever was handed over, whatever format it states.
function publicHalves(key: unknown): PublicKey | null {
  const [sign, box] = [
    textOf(Reflect.get(Object(key), 'sign')),
    textOf(Reflect.get(Object(key), 'box'))
  ]
  return sign === '' || box === '' ? null : { sign, box }
}

function keyPairOf(key: unknown): PublicKey | null {
  return isAcceptedKeyFormat(Reflect.get(Object(key), 'format')) ? publicHalves(key) : null
}

// A peer's key is read and offered, never stored, until the person has named
// it and said yes to main's own dialog: there is no way to add one silently. This machine's own key is never
// offered.
export class KeyOfferService {
  public constructor(private readonly ports: OfferPorts) {}

  public async pickedKey(): Promise<Offered> {
    const { desktop, translate, reader } = this.ports
    const filterName = translate('fileFilter.publicKey')
    const kind = { title: translate('dialog.addTrustedKey'), filterName, extension: 'diffbrokey' }
    const path = await desktop.pickFile(kind)
    return path === null ? err('cancelled') : this.offerFrom(() => reader.keyAt(path))
  }

  public async droppedKey(path: unknown): Promise<Offered> {
    if (typeof path !== 'string' || !this.ports.desktop.canRead(path)) return err('not-permitted')
    return this.offerFrom(() => this.ports.reader.keyAt(path))
  }

  // Peeked in main, checked, never stored: so a key copied out of any chat
  // app can be offered. A window never supplies the text.
  public async clipboardKey(): Promise<Offered> {
    const { desktop, reader } = this.ports
    return this.offerFrom(async () => reader.keyIn(await desktop.clipboardText()), 'no-key')
  }

  // The fingerprint is recomputed from the key material: a window's is never
  // taken, and neither is a window's word that the person agreed.
  public async trust(key: unknown, label: unknown): Promise<Result<Trusted, string>> {
    const pair = keyPairOf(key)
    if (!pair) return err('not-a-key')
    const fingerprint = this.ports.reader.fingerprintOf(pair.sign, pair.box)
    if (fingerprint === (await this.ports.identity.identity()).pub.fingerprint)
      return err('own-key')
    const named = await this.ports.trust.checkedName(fingerprint, label)
    if (!named.ok) return named
    if (!(await this.isTrustConfirmed(named.value, fingerprint))) return err('cancelled')
    await this.ports.trust.store(pair, fingerprint, named.value)
    return ok({ label: named.value, fingerprint, vouchedBy: await this.vouchedBy(key) })
  }

  // The name of an already trusted key that signed this one's rotation
  // record, or null. Advisory by construction: whoever holds a leaked key can
  // sign a rotation to one of their own, so a window must say which key
  // vouched.
  public async vouchedBy(key: unknown): Promise<string | null> {
    const record: unknown = Reflect.get(Object(key), 'rotation')
    const from = textOf(Reflect.get(Object(record), 'from'))
    const pair = publicHalves(key)
    if (from === '' || !pair) return null
    const trusted = await this.ports.trust.trustedKeys()
    const previous = trusted.find((entry) => entry['fingerprint'] === from)
    return this.voucher({ record, pair, from }, previous)
  }

  private isTrustConfirmed(label: string, fingerprint: string): Promise<boolean> {
    const { desktop, translate } = this.ports
    return desktop.isConfirmed({
      message: translate('dialog.trustKey.message'),
      detail: `${label}\n${groupedFingerprint(fingerprint)}`,
      confirmLabel: translate('dialog.trustKey.confirm')
    })
  }

  // The predecessor's signing key comes from the trust store, never from the
  // key's own file, or the record would vouch for itself.
  private voucher(
    claim: { record: unknown; pair: PublicKey; from: string },
    previous: TrustedKey | undefined
  ): string | null {
    const signKey = textOf(previous?.['sign'])
    if (signKey === '') return null
    const isVouched = this.ports.reader.isRotationValid(claim.record, signKey, claim.pair)
    return isVouched ? textOf(previous?.['label']) || claim.from : null
  }

  private async offerFrom(
    read: () => ReadKey | Promise<ReadKey>,
    fallback?: string
  ): Promise<Offered> {
    const reading = Promise.resolve().then(read)
    const parsed = await reading.catch((fault: unknown) => keyReadRefusal(fault, fallback))
    if (typeof parsed === 'string') return err(parsed)
    if (parsed.fp === (await this.ports.identity.identity()).pub.fingerprint) return err('own-key')
    const { key, fp: fingerprint, defaultLabel } = parsed
    return ok({ key, fingerprint, defaultLabel, vouchedBy: await this.vouchedBy(key) })
  }
}
