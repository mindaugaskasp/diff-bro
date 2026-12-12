// The one file that knows where the sealing of a shared diff lives: identity
// keys, the sealed file, opening one, key rotation and a key as text. The
// suites beside it are frozen through the conversion; only these bindings move.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as legacy from '../../../src/main/sealing.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

export const SHARE_FORMAT: string = legacy.SHARE_FORMAT
export const KEY_FORMAT: string = legacy.KEY_FORMAT
export const ROTATION_FORMAT: string = legacy.ROTATION_FORMAT
// The longest a sealed diff may live, enforced at both ends.
export const MAX_TTL_MS: number = legacy.MAX_TTL_MS

// ── identity keys ────────────────────────────────────────────────────────────

interface PublicKey {
  readonly format: string
  readonly sign: string
  readonly box: string
  readonly fingerprint: string
}

export interface Identity {
  readonly priv: { readonly sign: string; readonly box: string }
  readonly pub: PublicKey
}

export function newIdentity(): Identity {
  return ask(legacy.createIdentityKeys) as Identity
}

// Recomputed from the key material: a stated fingerprint is never trusted.
export function fingerprintOf(signPem: string, boxPem: string): string {
  return ask(legacy.fingerprint, signPem, boxPem) as string
}

// The whole recipient set as one value, whatever order it is given in.
export function audienceOf(fingerprints: readonly string[]): string {
  return ask(legacy.audienceOf, fingerprints) as string
}

// A key this machine trusts, as its trust store holds it.
export interface TrustedKey {
  readonly fingerprint: string
  readonly label: string
  readonly sign: string
  readonly box: string
}

export function trustedOf(identity: Identity, label: string): TrustedKey {
  const { fingerprint, sign, box } = identity.pub
  return { fingerprint, label, sign, box }
}

// ── the sealed file ──────────────────────────────────────────────────────────

export interface WrappedKey {
  readonly to: string
  readonly salt: string
  readonly iv: string
  readonly tag: string
  readonly key: string
}

// A .diffbro file, under the file format's own names.
export interface SealedFile {
  readonly format: string
  readonly to: string[]
  readonly epk: string
  readonly keys: WrappedKey[]
  readonly iv: string
  readonly tag: string
  readonly ciphertext: string
}

// Sealed by an identity for one recipient or several. Throws for nobody.
export function sealedFor(entry: unknown, sender: Identity, recipients: unknown): SealedFile {
  const signer = { priv: sender.priv, fingerprint: sender.pub.fingerprint }
  return ask(legacy.sealEntry, entry, signer, recipients) as SealedFile
}

export interface Opened {
  readonly entry?: Fields
  // The sender, by the name this machine knows them under, and by key.
  readonly from?: string
  readonly signer?: string
  readonly refusal?: string
}

// An answer, read by meaning: what was opened, or why it was refused.
function openedOf(answer: unknown): Opened {
  const refusal = (answer as Fields)['error']
  const told = Object.entries(answer as Fields).filter(
    ([name]) => name !== 'ok' && name !== 'error'
  )
  return { ...Object.fromEntries(told), ...(typeof refusal === 'string' ? { refusal } : {}) }
}

export function openedBy(
  ...[file, identity, trusted, now]: [unknown, Identity, readonly unknown[], number?]
): Opened {
  return openedOf(
    ask(legacy.openSealed, file, identity, trusted, ...(now === undefined ? [] : [now]))
  )
}

// With any of the keys this machine holds, the current one first.
export function openedByAny(
  ...[file, identities, trusted, now]: [
    unknown,
    readonly Identity[] | null,
    readonly unknown[],
    number?
  ]
): Opened {
  const answer = ask(
    legacy.openSealedWith,
    file,
    identities,
    trusted,
    ...(now === undefined ? [] : [now])
  )
  return openedOf(answer)
}

export function isShareShaped(file: unknown): boolean {
  return ask(legacy.hasShareShape, file) as boolean
}

// The only name a sealed file is written under: it says nothing of the diff.
export function shareFilename(file: unknown): string {
  return ask(legacy.shareFilename, file) as string
}

// Why an entry's lifetime is refused, or null.
export function ttlRefusal(entry: unknown, now?: number): string | null {
  return ask(legacy.ttlError, entry, ...(now === undefined ? [] : [now])) as string | null
}

// ── key rotation ─────────────────────────────────────────────────────────────

export interface Rotation {
  readonly format: string
  readonly from: string
  readonly to: string
  readonly at: number
  readonly byPrevious: string
  readonly bySelf: string
}

export function signedRotation(previous: Identity, next: Identity, when?: number): Rotation {
  return ask(legacy.signRotation, {
    oldPriv: previous.priv,
    oldFp: previous.pub.fingerprint,
    newPriv: next.priv,
    newFp: next.pub.fingerprint,
    ...(when === undefined ? {} : { at: when })
  }) as Rotation
}

// Whether both keys a record names signed it. The previous key comes from the
// trust store, never from the record's own file.
export function isRotationValid(
  record: unknown,
  previousSignKey: string,
  next: { sign: string; box: string }
): boolean {
  return ask(legacy.verifyRotation, record, previousSignKey, next) as boolean
}

// ── a public key as it travels ───────────────────────────────────────────────

export function isAcceptedKeyFormat(format: unknown): boolean {
  return ask(legacy.isAcceptedKeyFormat, format) as boolean
}

// A key rebuilt to the current format, carrying only what a peer may act on.
export function rebuiltPublicKey(key: unknown): Fields {
  return ask(legacy.rebuiltPublicKey, key) as Fields
}

export function encodedPublicKey(key: unknown): string {
  return ask(legacy.encodePublicKey, key) as string
}

// Throws for text that is not a key envelope.
export function decodedPublicKey(text: unknown): Fields {
  return ask(legacy.decodePublicKey, text) as Fields
}

// ── files the release before the conversion wrote ────────────────────────────

export interface GoldenFiles {
  readonly identities: Readonly<Record<'ana' | 'ben' | 'cy' | 'benNext', Identity>>
  // Two key files as text: one plain, one carrying a rotation record.
  readonly anaKeyText: string
  readonly rotatedKeyText: string
  readonly shareName: string
  readonly share: SealedFile
  readonly entry: Fields & { readonly createdAt: number; readonly expiresAt: number }
  readonly rotation: Rotation
  readonly snippetFile: unknown
  readonly bundle: Fields
  readonly passphrase: string
}

const GOLDEN = 'tests/data/golden/sharing'
const goldenText = (name: string): string => readFileSync(join(GOLDEN, name), 'utf8')

export function goldenFiles(): GoldenFiles {
  const expected = JSON.parse(goldenText('expected.json')) as GoldenFiles
  return {
    ...expected,
    identities: JSON.parse(goldenText('identities.json')) as GoldenFiles['identities'],
    anaKeyText: goldenText('ana.diffbrokey'),
    rotatedKeyText: goldenText('ben-rotated.diffbrokey'),
    share: JSON.parse(goldenText(expected.shareName)) as SealedFile,
    snippetFile: JSON.parse(goldenText('snippets.diffbro-snippets'))
  }
}
