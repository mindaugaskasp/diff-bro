import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { TrustedKey } from '../Domain/Trust/TrustedKey'
import type { Addresses } from './Ports/Addresses'
import type { TrustFile } from './Ports/TrustFile'

export type Reachable =
  | { readonly ok: true; readonly to: { label: unknown; email: unknown }[] }
  | { readonly ok?: never; readonly error: string; readonly who?: unknown[] }

const wantedKeys = (given: unknown): unknown[] =>
  Array.from(new Set(Array.isArray(given) ? given : [given]))

// Where a trusted key can be written to. An address is held to the Mail
// module's rules before it reaches disk, so a kept one can never carry a
// header separator.
export class AddressService {
  public constructor(
    private readonly file: TrustFile,
    private readonly addresses: Addresses
  ) {}

  // An empty address clears the one kept.
  public async keepEmail(
    fingerprint: unknown,
    email: unknown
  ): Promise<Result<{ fingerprint: string; email: string | null }, 'unknown' | 'bad-email'>> {
    const keys = await this.file.keys()
    const entry = keys.find((key) => key['fingerprint'] === fingerprint)
    if (!entry) return err('unknown')
    const address = this.addresses.normalizedEmail(email)
    if (address !== '' && !this.addresses.isValid(address)) return err('bad-email')
    const kept = address === '' ? withoutEmail(entry) : { ...entry, email: address }
    await this.file.keep(keys.map((key) => (key === entry ? kept : key)))
    return ok({ fingerprint: String(fingerprint), email: address === '' ? null : address })
  }

  // Addresses for some keys, in the order asked. They come from the trust
  // store, never from a window, so a hand-off only ever reaches someone
  // already trusted.
  public async addressesFor(fingerprints: unknown): Promise<Reachable> {
    const trusted = await this.file.keys()
    const wanted = wantedKeys(fingerprints)
    const found = wanted.map((wantedKey) => trusted.find((key) => key['fingerprint'] === wantedKey))
    const known = found.filter((key) => key !== undefined)
    if (wanted.length === 0 || known.length < wanted.length) return { error: 'unknown-recipient' }
    const unreachable = known.filter((key) => !this.addresses.isValid(key['email']))
    if (unreachable.length > 0)
      return { error: 'no-address', who: unreachable.map((key) => key['label']) }
    return { ok: true, to: known.map((key) => ({ label: key['label'], email: key['email'] })) }
  }
}

function withoutEmail(entry: TrustedKey): TrustedKey {
  return Object.fromEntries(Object.entries(entry).filter(([field]) => field !== 'email'))
}
