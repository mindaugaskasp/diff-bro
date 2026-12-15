// The one file that knows where a key as text and a key's name live: what a
// pasted block is read as, and the rules a contact's name is held to. The
// suite beside it was frozen through the conversion; only these bindings moved.
import { distinctKeyName as moduleDistinctKeyName } from '../../../src/Modules/Sharing/Domain/KeyName/distinctKeyName'
import { importedKeyName as moduleImportedKeyName } from '../../../src/Modules/Sharing/Domain/KeyName/importedKeyName'
import { isSameKeyName as moduleIsSameKeyName } from '../../../src/Modules/Sharing/Domain/KeyName/isSameKeyName'
import { keyNameLength as moduleKeyNameLength } from '../../../src/Modules/Sharing/Domain/KeyName/keyNameLength'
import { keyNameProblem as moduleKeyNameProblem } from '../../../src/Modules/Sharing/Domain/KeyName/keyNameProblem'
import { keyReadRefusal as moduleKeyReadRefusal } from '../../../src/Modules/Sharing/Domain/PublicKey/keyReadRefusal'
import { MAX_KEY_NAME as MODULE_MAX_KEY_NAME } from '../../../src/Modules/Sharing/Domain/KeyName/maxKeyName'
import { nameHolder } from '../../../src/Modules/Sharing/Domain/KeyName/nameHolder'
import { normalizeKeyName as moduleNormalizeKeyName } from '../../../src/Modules/Sharing/Domain/KeyName/normalizeKeyName'
import { MAX_KEY_TEXT_BYTES as MODULE_MAX_KEY_TEXT_BYTES } from '../../../src/Modules/Sharing/Infrastructure/PublicKey/maxKeyTextBytes'
import { pairingKeyText as modulePairingKeyText } from '../../../src/Modules/Sharing/Infrastructure/PublicKey/pairingKeyText'
import { parseKeyText } from '../../../src/Modules/Sharing/Infrastructure/PublicKey/parseKeyText'
import { parsePairingKey } from '../../../src/Modules/Sharing/Infrastructure/PublicKey/parsePairingKey'

type Fields = Readonly<Record<string, unknown>>

// ── a key as text ────────────────────────────────────────────────────────────

export const MAX_KEY_TEXT_BYTES: number = MODULE_MAX_KEY_TEXT_BYTES

export interface ParsedKey {
  // The key, rebuilt to the current format.
  readonly key?: Fields
  // Recomputed from the key material, never read from the text.
  readonly fp?: string
  readonly defaultLabel?: string
  readonly refusal?: string
}

function parsedBy(parse: (text: unknown) => object, text: unknown): ParsedKey {
  try {
    const parsed = parse(text) as Required<ParsedKey>
    return { key: { ...parsed.key }, fp: parsed.fp, defaultLabel: parsed.defaultLabel }
  } catch (fault) {
    return { refusal: fault instanceof Error ? fault.message : String(fault) }
  }
}

// What a pasted block is read as: a key, or why it is not one.
export function parsedKeyText(text: unknown): ParsedKey {
  return parsedBy(parseKeyText, text)
}

// A key exchanged by pairing: the name inside it is never read.
export function parsedPairingKey(text: unknown): ParsedKey {
  return parsedBy(parsePairingKey, text)
}

export function pairingKeyText(key: unknown): string {
  return modulePairingKeyText(Object(key) as object)
}

// ── a key's name ─────────────────────────────────────────────────────────────

export const MAX_KEY_NAME: number = MODULE_MAX_KEY_NAME

export function normalizeKeyName(name: unknown): string {
  return moduleNormalizeKeyName(name)
}

// In characters as a reader counts them.
export function keyNameLength(name: string): number {
  return moduleKeyNameLength(name)
}

export function keyNameProblem(name: unknown): string | null {
  return moduleKeyNameProblem(name)
}

export function isSameKeyName(first: unknown, second: unknown): boolean {
  return moduleIsSameKeyName(first, second)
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
  return nameHolder(trusted, name, fingerprint)
}

// The name with the first free " (n)" after it, shortened so it still fits.
export function distinctKeyName(
  name: unknown,
  trusted: readonly Named[],
  fingerprint?: string
): string {
  return moduleDistinctKeyName(name, trusted, fingerprint ?? null)
}

// A name read from a key file or text: refused, never cut, when too long.
export function importedKeyName(name: unknown): { name: string } | { refusal: string } {
  try {
    return { name: moduleImportedKeyName(name) }
  } catch (fault) {
    return { refusal: fault instanceof Error ? fault.message : String(fault) }
  }
}

// What a failed key read reports: that its name was too long, or the fallback.
export function keyReadRefusal(fault: unknown, fallback?: string): string {
  return moduleKeyReadRefusal(fault, fallback)
}
