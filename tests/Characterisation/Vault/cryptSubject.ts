// The one file that knows where the vault's cipher, the key derivation and
// the rules for reading a store live. The suites beside it are frozen through
// the conversion; only these bindings move.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  diffAad as legacyDiffAad,
  snippetAad as legacySnippetAad
} from '../../../src/shared-legacy/entryAad.js'
import * as legacyKdf from '../../../src/main/kdf.js'
import * as legacyEntries from '../../../src/main/storeEntries.js'
import { vaultDecrypt, vaultEncrypt } from '../../../src/main/vaultCrypt.js'

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── the cipher ───────────────────────────────────────────────────────────────

// What is kept in place of a text: a nonce, and the ciphertext with its tag.
export interface Box {
  readonly nonce: string
  readonly ciphertext: string
}

type Fields = Readonly<Record<string, unknown>>

// A box as it is kept on disk and sent over a channel, read from either form.
export function keptBox(box: unknown): unknown {
  if (typeof box !== 'object' || box === null) return box
  const { nonce, ciphertext, ...others } = box as Fields
  return {
    ...others,
    ...(nonce === undefined ? {} : { iv: nonce }),
    ...(ciphertext === undefined ? {} : { ['data']: ciphertext })
  }
}

export function boxOf(kept: unknown): Box {
  const fields = kept as Fields
  return { nonce: fields['iv'] as string, ciphertext: fields['data'] as string }
}

// The bound text is authenticated with the box, never kept in it.
export function sealText(key: Uint8Array, plaintext: string, bound: string): Box {
  return boxOf(ask(vaultEncrypt, key, plaintext, bound))
}

// The text, or null when the box, the key or the bound text is not the one it
// was sealed with.
export function openText(key: Uint8Array, box: unknown, bound: string): string | null {
  return ask(vaultDecrypt, key, keptBox(box), bound) as string | null
}

// ── what an entry's box is bound to ──────────────────────────────────────────

export function snippetBinding(id: string, salt: string, createdAt: number): string {
  return ask(legacySnippetAad, id, salt, createdAt) as string
}

export function diffBinding(
  ...[id, createdAt, expiresAt, from]: [string, number, number | null, (string | null)?]
): string {
  return ask(legacyDiffAad, id, createdAt, expiresAt, from) as string
}

// ── key derivation ───────────────────────────────────────────────────────────

export interface Cost {
  readonly N: number
  readonly r: number
  readonly p: number
}

export const KEY_BYTES: number = legacyKdf.SCRYPT_KEYLEN
export const PINNED_COST: Cost = legacyKdf.SCRYPT_PARAMS

// The cost a file recorded, or null when it is malformed or out of bounds.
export function costFrom(recorded: unknown): Cost | null {
  return ask(legacyKdf.scryptParamsFor, { kdf: recorded }) as Cost | null
}

export function derivedKey(passphrase: string, salt: Uint8Array, cost?: Cost): Promise<Uint8Array> {
  return ask(legacyKdf.deriveKey, passphrase, salt, ...(cost ? [cost] : [])) as Promise<Uint8Array>
}

// ── reading a store's plain metadata ─────────────────────────────────────────

// A store file's text as an object, whatever the text is.
export function parsedStore(raw: unknown): unknown {
  return ask(legacyEntries.parseStore, raw)
}

export function entriesOf(store: unknown): unknown[] {
  return ask(legacyEntries.entriesOf, store) as unknown[]
}

export function isSecretEntry(entry: unknown): boolean {
  return ask(legacyEntries.isSecretEntry, entry) as boolean
}

// ── files the release before the conversion wrote ────────────────────────────

interface GoldenEntry {
  readonly id: string
  readonly createdAt: number
  readonly plaintext: string
  readonly box: Box
}

export interface GoldenFiles {
  readonly folder: string
  // The key file's text, and the key in it.
  readonly keyText: string
  readonly key: Uint8Array
  readonly diff: GoldenEntry & { readonly expiresAt: number; readonly from: string }
  readonly snippet: GoldenEntry & { readonly aadSalt: string }
  readonly proposal: {
    readonly id: string
    readonly kind: string
    readonly createdAt: number
    readonly body: Fields
  }
  readonly derived: readonly {
    readonly passphrase: string
    readonly salt: string
    readonly cost: Cost
    readonly key: string
  }[]
}

const GOLDEN = 'tests/data/golden/vault'
const goldenJson = (name: string): unknown => JSON.parse(readFileSync(join(GOLDEN, name), 'utf8'))

export function goldenFiles(): GoldenFiles {
  const entries = goldenJson('entries.json') as Record<'diff' | 'snippet', Fields>
  const keyText = readFileSync(join(GOLDEN, 'vault.key'), 'utf8')
  return {
    folder: GOLDEN,
    keyText,
    key: Buffer.from(keyText.slice('plain:'.length), 'base64'),
    diff: { ...entries.diff, box: boxOf(entries.diff) } as unknown as GoldenFiles['diff'],
    snippet: {
      ...entries.snippet,
      box: boxOf(entries.snippet)
    } as unknown as GoldenFiles['snippet'],
    proposal: goldenJson('proposal.json') as GoldenFiles['proposal'],
    derived: goldenJson('kdf.json') as GoldenFiles['derived']
  }
}
