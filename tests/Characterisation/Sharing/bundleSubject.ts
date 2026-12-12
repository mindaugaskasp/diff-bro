// The one file that knows where the passphrase-sealed snippet file and the
// vetting of a restored configuration live. The suites beside it are frozen
// through the conversion; only these bindings move.
import * as legacyCore from '../../../src/main/shareCore.js'
import * as legacySnippets from '../../../src/main/snippetSealing.js'
import type { Identity } from './sealingSubject'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// An answer, read by meaning: what it told, or why it refused.
function outcomeOf(answer: unknown): Fields {
  const refusal = (answer as Fields)['error']
  const told = Object.entries(answer as Fields).filter(
    ([name]) => name !== 'ok' && name !== 'error'
  )
  return { ...Object.fromEntries(told), ...(refusal === undefined ? {} : { refusal }) }
}

// ── snippets sealed under a passphrase ───────────────────────────────────────

export const SNIPPET_FORMAT: string = legacySnippets.SNIPPET_FORMAT
export const SNIPPET_LIMITS: Readonly<Record<string, number>> = legacySnippets.SNIPPET_LIMITS

// Why a bundle is not one, or is too big to take; null when it is well formed.
export function bundleRefusal(
  bundle: unknown,
  limits?: Readonly<Record<string, number>>
): string | null {
  return ask(legacySnippets.validateSnippetBundle, bundle, ...(limits ? [limits] : [])) as
    string | null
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
  return ask(legacySnippets.sealSnippets, bundle, passphrase, sender) as Promise<SnippetFile>
}

// The bundle and who signed it, by a key this machine trusts or null; or why not.
export async function openedSnippets(
  file: unknown,
  passphrase: string,
  trusted?: unknown
): Promise<Fields> {
  const given = trusted === undefined ? [] : [trusted]
  return outcomeOf(await ask(legacySnippets.openSnippets, file, passphrase, ...given))
}

// ── a restored configuration ─────────────────────────────────────────────────

export const VAULT_LIMITS: Readonly<Record<string, number>> = legacyCore.VAULT_LIMITS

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
  const deps = snippetRefusal ? [{ snippetError: snippetRefusal }] : []
  return outcomeOf(ask(legacyCore.validateRestoredConfig, bundle, ...deps))
}

// The fault of an identity that cannot be loaded.
export function identityFault(): Error {
  return new legacyCore.IdentityUnavailable()
}

// A channel's answer through the identity guard: what it told, a refusal for
// a fault a window can be told of, or the fault thrown on.
export async function guardedAnswer(
  run: (...given: readonly unknown[]) => Promise<unknown>,
  ...given: readonly unknown[]
): Promise<unknown> {
  const guarded = ask(legacyCore.guardIdentity, run) as typeof run
  const answer = await guarded(...given)
  const isRefusal = typeof answer === 'object' && answer !== null && 'error' in answer
  return isRefusal ? outcomeOf(answer) : answer
}
