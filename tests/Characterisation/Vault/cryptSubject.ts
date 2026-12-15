// The one file that knows where the vault's cipher, the key derivation and
// the rules for reading a store live. The suites beside it were frozen through
// the conversion; only these bindings moved.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Box as KeptBox } from '../../../src/Modules/Vault/Domain/Box'
import { costFrom as moduleCostFrom } from '../../../src/Modules/Vault/Domain/costFrom'
import { diffBinding as moduleDiffBinding } from '../../../src/Modules/Vault/Domain/diffBinding'
import { entriesOf as moduleEntriesOf } from '../../../src/Modules/Vault/Domain/entriesOf'
import { isSecretEntry as moduleIsSecretEntry } from '../../../src/Modules/Vault/Domain/isSecretEntry'
import { KEY_BYTES as MODULE_KEY_BYTES } from '../../../src/Modules/Vault/Domain/keyBytes'
import { parsedStore as moduleParsedStore } from '../../../src/Modules/Vault/Domain/parsedStore'
import { snippetBinding as moduleSnippetBinding } from '../../../src/Modules/Vault/Domain/snippetBinding'
import { openText as moduleOpenText } from '../../../src/Modules/Vault/Infrastructure/openText'
import { scryptDeriver } from '../../../src/Modules/Vault/Infrastructure/scryptDeriver'
import { sealText as moduleSealText } from '../../../src/Modules/Vault/Infrastructure/sealText'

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
  return boxOf(moduleSealText(key, plaintext, bound))
}

// The text, or null when the box, the key or the bound text is not the one it
// was sealed with.
export function openText(key: Uint8Array, box: unknown, bound: string): string | null {
  return moduleOpenText(key, keptBox(box) as Partial<KeptBox>, bound)
}

// ── what an entry's box is bound to ──────────────────────────────────────────

export function snippetBinding(id: string, salt: string, createdAt: number): string {
  return moduleSnippetBinding(id, salt, createdAt)
}

export function diffBinding(
  ...[id, createdAt, expiresAt, from]: [string, number, number | null, (string | null)?]
): string {
  return moduleDiffBinding(id, createdAt, expiresAt, from)
}

// ── key derivation ───────────────────────────────────────────────────────────

export interface Cost {
  readonly N: number
  readonly r: number
  readonly p: number
}

export const KEY_BYTES: number = MODULE_KEY_BYTES
export const PINNED_COST: Cost = scryptDeriver.pinnedCost

// The cost a file recorded, or null when it is malformed or out of bounds.
export function costFrom(recorded: unknown): Cost | null {
  return moduleCostFrom(recorded)
}

export function derivedKey(passphrase: string, salt: Uint8Array, cost?: Cost): Promise<Uint8Array> {
  return scryptDeriver.deriveKey(passphrase, salt, cost ?? scryptDeriver.pinnedCost)
}

// ── reading a store's plain metadata ─────────────────────────────────────────

// A store file's text as an object, whatever the text is.
export function parsedStore(raw: unknown): unknown {
  return moduleParsedStore(raw)
}

export function entriesOf(store: unknown): unknown[] {
  return moduleEntriesOf(store)
}

export function isSecretEntry(entry: unknown): boolean {
  return moduleIsSecretEntry(entry)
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
