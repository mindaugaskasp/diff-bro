import type { Asking } from '../../../src/Modules/Claude/Application/Asking'
import type { Differ } from '../../../src/Modules/Claude/Application/Ports/Differ'
import type { Library } from '../../../src/Modules/Claude/Application/Ports/Library'
import type { Grant, Scope } from '../../../src/Modules/Claude/Domain/Grant/Grant'
import { scopesFrom } from '../../../src/Modules/Claude/Domain/Grant/scopesFrom'
import type { Vocabulary } from '../../../src/Modules/Claude/Domain/Input/Vocabulary'

export const KEY = new Uint8Array([1, 2, 3])

export function grantWith(...scopes: Scope[]): Grant {
  return {
    isEnabled: true,
    scopes: scopesFrom(Object.fromEntries(scopes.map((scope) => [scope, true])))
  }
}

export function askingWith(grant: Grant, proposalId: string | null = 'p1'): Asking {
  return { grant, key: KEY, now: 100, propose: () => proposalId }
}

export const VOCABULARY: Vocabulary = {
  languages: ['sql', 'php'],
  maxTagDepth: 3,
  isTagTooDeep: (tag) => tag.split('/').length > 3
}

// A library whose sealed text is the entry's own `sealed` field, opened only
// under the key above and the metadata it was sealed with.
export function libraryOf(snippets: readonly object[], diffs: readonly object[] = []): Library {
  return {
    snippetsText: () => JSON.stringify({ entries: snippets }),
    vaultText: () => JSON.stringify({ entries: diffs }),
    openedText: (key, entry, aad) =>
      key === KEY && aad === `aad ${String(entry['id'])}` ? String(entry['sealed']) : null,
    snippetAad: (entry) => `aad ${String(entry['id'])}`,
    diffAad: (entry) => `aad ${String(entry['id'])}`
  }
}

// Null for a side that says it is too long.
export const differ: Differ = (left, right, labels) =>
  left === 'too long'
    ? null
    : { patch: `${labels?.leftLabel ?? 'a'}:${left}>${right}`, added: 1, removed: 2 }
