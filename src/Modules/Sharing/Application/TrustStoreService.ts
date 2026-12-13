import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { keyNameProblem } from '../Domain/KeyName/keyNameProblem'
import { nameHolder } from '../Domain/KeyName/nameHolder'
import { normalizeKeyName } from '../Domain/KeyName/normalizeKeyName'
import type { PublicKey } from '../Domain/PublicKey/PublicKey'
import type { TrustedKey } from '../Domain/Trust/TrustedKey'
import type { TrustFile } from './Ports/TrustFile'

type NameRefusal = 'name-empty' | 'name-too-long' | 'name-taken'

interface Named {
  readonly fingerprint: string
  readonly label: string
}

const fingerprintOf = (key: TrustedKey): unknown => key['fingerprint']
const namedOf = (keys: readonly TrustedKey[]): Named[] =>
  keys.map((key) => ({ fingerprint: String(key['fingerprint']), label: String(key['label']) }))

// Who this machine trusts. Every entry is a key that was named and confirmed
// by the person: there is no way in that skips that.
export class TrustStoreService {
  public constructor(
    private readonly file: TrustFile,
    private readonly now: () => number
  ) {}

  public trustedKeys(): Promise<TrustedKey[]> {
    return this.file.keys()
  }

  // Adds a key, or replaces it. When it was first trusted and its address
  // are kept: trusting a key again after a rotation must not drop them.
  public async store(key: PublicKey, fingerprint: string, label: string): Promise<void> {
    const before = await this.file.keys()
    const previous = before.find((entry) => fingerprintOf(entry) === fingerprint)
    const named = { fingerprint, label: label.trim() || fingerprint, sign: key.sign, box: key.box }
    const entry = { ...named, addedAt: previous?.['addedAt'] ?? this.now() }
    const email = previous?.['email']
    const others = before.filter((kept) => fingerprintOf(kept) !== fingerprint)
    await this.file.keep([...others, email ? { ...entry, email } : entry])
  }

  // The whole store, from a restored configuration. It must already be
  // vetted: this writes what it is given.
  public async replace(keys: readonly TrustedKey[]): Promise<void> {
    await this.file.keep(keys)
  }

  public async remove(fingerprint: unknown): Promise<Result<null, 'unknown-recipient'>> {
    const before = await this.file.keys()
    const others = before.filter((entry) => fingerprintOf(entry) !== fingerprint)
    if (others.length === before.length) return err('unknown-recipient')
    await this.file.keep(others)
    return ok(null)
  }

  // A name no other key wears, within the length a name may be.
  public async checkedName(
    fingerprint: unknown,
    label: unknown
  ): Promise<Result<string, NameRefusal>> {
    const problem = keyNameProblem(label)
    if (problem) return err(problem === 'empty' ? 'name-empty' : 'name-too-long')
    const isTaken = nameHolder(namedOf(await this.file.keys()), label, fingerprint) !== null
    return isTaken ? err('name-taken') : ok(normalizeKeyName(label))
  }

  public async rename(
    fingerprint: unknown,
    label: unknown
  ): Promise<Result<{ label: string; fingerprint: string }, NameRefusal | 'unknown'>> {
    const keys = await this.file.keys()
    const entry = keys.find((key) => fingerprintOf(key) === fingerprint)
    if (!entry) return err('unknown')
    const named = await this.checkedName(fingerprint, label)
    if (!named.ok) return named
    await this.file.keep(keys.map((key) => (key === entry ? { ...key, label: named.value } : key)))
    return ok({ label: named.value, fingerprint: String(fingerprint) })
  }

  // What a window is shown: never key material.
  public async rows(): Promise<{ fingerprint: string; label: string; email: string | null }[]> {
    const keys = await this.file.keys()
    return keys.map((key) => {
      const email = key['email']
      const named = { fingerprint: String(key['fingerprint']), label: String(key['label']) }
      return { ...named, email: typeof email === 'string' ? email : null }
    })
  }
}
