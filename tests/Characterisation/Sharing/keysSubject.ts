// The one file that knows where a key as text and a key's name live: what a
// pasted block is read as, and the rules a contact's name is held to. The
// suite beside it is frozen through the conversion; only these bindings move.
import * as legacyText from '../../../src/main/keyText.js'
import * as legacyName from '../../../src/shared-legacy/keyName.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── a key as text ────────────────────────────────────────────────────────────

export const MAX_KEY_TEXT_BYTES: number = legacyText.MAX_KEY_TEXT_BYTES

export interface ParsedKey {
  // The key, rebuilt to the current format.
  readonly key?: Fields
  // Recomputed from the key material, never read from the text.
  readonly fp?: string
  readonly defaultLabel?: string
  readonly refusal?: string
}

function parsedBy(parse: unknown, text: unknown): ParsedKey {
  try {
    return ask(parse, text) as ParsedKey
  } catch (fault) {
    return { refusal: fault instanceof Error ? fault.message : String(fault) }
  }
}

// What a pasted block is read as: a key, or why it is not one.
export function parsedKeyText(text: unknown): ParsedKey {
  return parsedBy(legacyText.parseKeyText, text)
}

// A key exchanged by pairing: the name inside it is never read.
export function parsedPairingKey(text: unknown): ParsedKey {
  return parsedBy(legacyText.parsePairingKey, text)
}

export function pairingKeyText(key: unknown): string {
  return ask(legacyText.pairingKeyText, key) as string
}

// ── a key's name ─────────────────────────────────────────────────────────────

export const MAX_KEY_NAME: number = legacyName.MAX_KEY_NAME

export function normalizeKeyName(name: unknown): string {
  return ask(legacyName.normalizeKeyName, name) as string
}

// In characters as a reader counts them.
export function keyNameLength(name: string): number {
  return ask(legacyName.keyNameLength, name) as number
}

export function keyNameProblem(name: unknown): string | null {
  return ask(legacyName.keyNameProblem, name) as string | null
}

export function isSameKeyName(first: unknown, second: unknown): boolean {
  return ask(legacyName.isSameKeyName, first, second) as boolean
}

export interface Named {
  readonly fingerprint: string
  readonly label: string
}

// Another key already wearing a name, or null.
export function holderOf(
  trusted: readonly Named[],
  name: unknown,
  fingerprint: unknown
): Named | null {
  return ask(legacyName.takenBy, trusted, name, fingerprint) as Named | null
}

// The name with the first free " (n)" after it, shortened so it still fits.
export function distinctKeyName(
  name: unknown,
  trusted: readonly Named[],
  fingerprint?: string
): string {
  return ask(
    legacyName.distinctKeyName,
    name,
    trusted,
    ...(fingerprint ? [fingerprint] : [])
  ) as string
}

// A name read from a key file or text: refused, never cut, when too long.
export function importedKeyName(name: unknown): { name: string } | { refusal: string } {
  try {
    return { name: ask(legacyName.importedKeyName, name) as string }
  } catch (fault) {
    return { refusal: fault instanceof Error ? fault.message : String(fault) }
  }
}

// What a failed key read reports: that its name was too long, or the fallback.
export function keyReadRefusal(fault: unknown, fallback?: string): string {
  return ask(
    legacyName.keyReadError,
    fault,
    ...(fallback === undefined ? [] : [fallback])
  ) as string
}
