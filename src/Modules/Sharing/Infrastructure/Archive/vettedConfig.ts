import { utf8Length } from '../../../../Shared/Kernel/utf8Length'
import { VAULT_LIMITS } from '../../Domain/Archive/vaultLimits'
import { fingerprintOf } from '../PublicKey/fingerprintOf'

type Fields = Readonly<Record<string, unknown>>

export interface Vetting {
  readonly isValidEmail: (email: unknown) => boolean
  // Why the snippets a backup carries may not be written, or null.
  readonly snippetRefusal?: ((snippets: unknown) => string | null | undefined) | undefined
}

export type Vetted =
  | { readonly error: string }
  | { readonly identity: unknown; readonly trusted: Fields[] | null; readonly vault: unknown }

const isRecord = (given: unknown): given is Fields => typeof given === 'object' && given !== null
const isAbsent = (given: unknown): boolean => given === null || given === undefined

// The stored fingerprint is a claim; one recomputed from the keys is the
// fact. Anything that will not parse fails here.
function isTrustedEntry(entry: unknown): entry is Fields {
  if (!isRecord(entry)) return false
  const { fingerprint, sign, box } = entry
  if (typeof fingerprint !== 'string' || typeof sign !== 'string' || typeof box !== 'string')
    return false
  try {
    return fingerprintOf(sign, box) === fingerprint
  } catch {
    return false
  }
}

function isRestorableIdentity(identity: unknown): boolean {
  if (!isRecord(identity) || !isRecord(identity['priv'])) return false
  const { sign, box } = identity['priv']
  return Boolean(sign) && Boolean(box) && isTrustedEntry(identity['pub'])
}

// An address is a convenience, not a credential: a bad one drops the field,
// not the key. Dropping is still required, since an unvetted address would
// reach a mailto: header.
function withVettedEmail(entry: Fields, isValidEmail: Vetting['isValidEmail']): Fields {
  if (isValidEmail(entry['email'])) return entry
  return Object.fromEntries(Object.entries(entry).filter(([field]) => field !== 'email'))
}

function isNameWithin(name: unknown): boolean {
  return isAbsent(name) || (typeof name === 'string' && utf8Length(name) <= VAULT_LIMITS.nameBytes)
}

function hasTagsWithin(tags: unknown): boolean {
  if (isAbsent(tags)) return true
  const isShort = Array.isArray(tags) && tags.length <= VAULT_LIMITS.tagsPerDiff
  return isShort && tags.every((tag) => typeof tag === 'string')
}

function isRestorableDiff(diff: unknown): boolean {
  if (!isRecord(diff) || !isRecord(diff['payload'])) return false
  return isNameWithin(diff['name']) && hasTagsWithin(diff['tags'])
}

// The vetted bundle, null when the backup carried none, false when unusable.
function vaultVerdict(vault: unknown): unknown {
  if (isAbsent(vault)) return null
  const diffs: unknown = isRecord(vault) ? vault['diffs'] : null
  if (!Array.isArray(diffs) || diffs.length > VAULT_LIMITS.diffs) return false
  return diffs.every(isRestorableDiff) && vault
}

// The vetted keys, null when the backup carried no list, false when unusable.
function trustVerdict(
  trusted: unknown,
  isValidEmail: Vetting['isValidEmail']
): Fields[] | null | false {
  if (!Array.isArray(trusted)) return null
  return (
    trusted.every(isTrustedEntry) && trusted.map((entry) => withVettedEmail(entry, isValidEmail))
  )
}

// Vet a decrypted backup before any of it is written. A file that decrypts
// is still untrusted input: a trust store written unvetted once made every
// later sealed import throw.
function snippetsRefusal(snippets: unknown, vetting: Vetting): string | null {
  const refusal = isAbsent(snippets) ? null : vetting.snippetRefusal?.(snippets)
  // An empty reason is no refusal.
  return refusal === undefined || refusal === '' ? null : refusal
}

function partsOf(bundle: Fields, vetting: Vetting): Vetted {
  const { identity, trusted, vault } = bundle
  const keys = trustVerdict(trusted, vetting.isValidEmail)
  const diffs = vaultVerdict(vault)
  const hasIdentity = isAbsent(identity) || isRestorableIdentity(identity)
  if (!hasIdentity || keys === false || diffs === false) return { error: 'malformed' }
  return { identity: identity ?? null, trusted: keys, vault: diffs }
}

export function vettedConfig(bundle: Fields, vetting: Vetting): Vetted {
  const refusal = snippetsRefusal(bundle['snippets'], vetting)
  return refusal === null ? partsOf(bundle, vetting) : { error: refusal }
}
