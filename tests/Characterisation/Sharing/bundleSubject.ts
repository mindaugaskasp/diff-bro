// The one file that knows where the passphrase-sealed snippet file and the
// vetting of a restored configuration live. The suites beside it were frozen
// through the conversion; only these bindings moved.
import { isValidEmail } from '../../../src/Modules/Mail/Domain/isValidEmail'
import { guardedByIdentity } from '../../../src/Modules/Sharing/Application/guardedByIdentity'
import { bundleRefusal as moduleBundleRefusal } from '../../../src/Modules/Sharing/Domain/SnippetBundle/bundleRefusal'
import { IdentityUnavailableError } from '../../../src/Modules/Sharing/Domain/Identity/IdentityUnavailableError'
import { SNIPPET_FORMAT as MODULE_SNIPPET_FORMAT } from '../../../src/Modules/Sharing/Domain/SnippetBundle/snippetFormat'
import { SNIPPET_LIMITS as MODULE_SNIPPET_LIMITS } from '../../../src/Modules/Sharing/Domain/SnippetBundle/snippetLimits'
import { VAULT_LIMITS as MODULE_VAULT_LIMITS } from '../../../src/Modules/Sharing/Domain/Archive/vaultLimits'
import { openSnippets } from '../../../src/Modules/Sharing/Infrastructure/SnippetBundle/openSnippets'
import { sealSnippets } from '../../../src/Modules/Sharing/Infrastructure/SnippetBundle/sealSnippets'
import { vettedConfig as moduleVettedConfig } from '../../../src/Modules/Sharing/Infrastructure/Archive/vettedConfig'
import { scryptDeriver } from '../../../src/Modules/Vault/Infrastructure/scryptDeriver'
import type { Identity } from './sealingSubject'

type Fields = Readonly<Record<string, unknown>>

// An answer, read by meaning: what it told, or why it refused.
function outcomeOf(answer: unknown): Fields {
  const refusal = (answer as Fields)['error']
  const told = Object.entries(answer as Fields).filter(
    ([name]) => name !== 'ok' && name !== 'error'
  )
  return { ...Object.fromEntries(told), ...(refusal === undefined ? {} : { refusal }) }
}

// ── snippets sealed under a passphrase ───────────────────────────────────────

export const SNIPPET_FORMAT: string = MODULE_SNIPPET_FORMAT
export const SNIPPET_LIMITS: Readonly<Record<string, number>> = MODULE_SNIPPET_LIMITS

// Why a bundle is not one, or is too big to take; null when it is well formed.
export function bundleRefusal(
  bundle: unknown,
  limits?: Readonly<Record<string, number>>
): string | null {
  return limits ? moduleBundleRefusal(bundle, limits) : moduleBundleRefusal(bundle)
}

// The snippet file, under the file format's own names.
export interface SnippetFile {
  readonly format: string
  readonly kdf: { readonly N: number; readonly r: number; readonly p: number }
  readonly salt: string
  readonly iv: string
  readonly tag: string
  readonly ciphertext: string
}

export function sealedSnippets(
  bundle: unknown,
  passphrase: string,
  sender: Identity
): Promise<SnippetFile> {
  return sealSnippets(bundle, { passphrase, deriver: scryptDeriver }, sender)
}

// The bundle and who signed it, by a key this machine trusts or null; or why not.
export async function openedSnippets(
  file: unknown,
  passphrase: string,
  trusted?: unknown
): Promise<Fields> {
  const secret = { passphrase, deriver: scryptDeriver }
  const opened =
    trusted === undefined ? openSnippets(file, secret) : openSnippets(file, secret, trusted)
  return outcomeOf(await opened)
}

// ── a restored configuration ─────────────────────────────────────────────────

export const VAULT_LIMITS: Readonly<Record<string, number>> = MODULE_VAULT_LIMITS

// What may be written of a decrypted backup, or why none of it may.
export interface Vetted {
  readonly identity?: unknown
  readonly trusted?: unknown
  readonly vault?: unknown
  readonly refusal?: unknown
}

export function vettedConfig(
  bundle: Fields,
  snippetRefusal?: (snippets: unknown) => string | null
): Vetted {
  return outcomeOf(moduleVettedConfig(bundle, { isValidEmail, snippetRefusal }))
}

// The fault of an identity that cannot be loaded.
export function identityFault(): Error {
  return new IdentityUnavailableError()
}

// A channel's answer through the identity guard: what it told, a refusal for
// a fault a window can be told of, or the fault thrown on.
export async function guardedAnswer(
  run: (...given: readonly unknown[]) => Promise<unknown>,
  ...given: readonly unknown[]
): Promise<unknown> {
  const guarded = guardedByIdentity(run)
  const answer = await guarded(...given)
  const isRefusal = typeof answer === 'object' && answer !== null && 'error' in answer
  return isRefusal ? outcomeOf(answer) : answer
}
