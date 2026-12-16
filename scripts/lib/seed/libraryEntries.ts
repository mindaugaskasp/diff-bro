import { randomUUID } from 'node:crypto'
import type { DiffSeed, SnippetSeed } from './workerContract.ts'
import type { SealedBox } from './workerPorts.ts'

export type Seal = (text: string, bound: string) => SealedBox
export type TagRegister = (names: readonly string[]) => string[]

export interface SnippetRecord extends SealedBox {
  readonly id: string
  readonly aadSalt: string
  readonly name: string
  readonly createdAt: number
  readonly updatedAt: number
  readonly language: string
  readonly detected: string
  readonly ['favorite']: boolean
  readonly ['secret']: boolean
  readonly tags: readonly string[]
}

export interface DiffRecord extends SealedBox {
  readonly id: string
  readonly name: string
  readonly createdAt: number
  readonly expiresAt: number | null
  readonly from: string | null
  readonly ['favorite']: boolean
  readonly tags: readonly string[]
  readonly sharedTo: readonly string[]
}

const SNIPPET_SPACING = 3 * 3600_000
const UNFORMATTED = new Set(['auto', 'plaintext'])

export const snippetBinding = (entry: SnippetRecord): string =>
  [entry.id, entry.aadSalt, entry.createdAt].join('|')

export const diffBinding = (entry: Omit<DiffRecord, 'iv' | 'data'>): string =>
  [entry.id, entry.createdAt, entry.expiresAt, entry.from ?? ''].join('|')

const formatTag = (language: string): string[] =>
  language && !UNFORMATTED.has(language) ? [language] : []

function snippetEntry(snippet: SnippetSeed, createdAt: number, tags: string[]): SnippetRecord {
  return {
    id: randomUUID(),
    aadSalt: randomUUID(),
    name: snippet.name,
    createdAt,
    updatedAt: createdAt,
    language: snippet.language,
    detected: snippet.language,
    ['favorite']: snippet.favorite === true,
    ['secret']: snippet.secret === true,
    tags,
    iv: '',
    ['data']: ''
  }
}

export function buildSnippets(
  snippets: readonly SnippetSeed[],
  register: TagRegister,
  seal: Seal
): SnippetRecord[] {
  const newest = Date.now()
  return snippets.map((snippet, index) => {
    const tags = register([...formatTag(snippet.language), ...snippet.tags])
    const entry = snippetEntry(snippet, newest - index * SNIPPET_SPACING, tags)
    return { ...entry, ...seal(snippet.content, snippetBinding(entry)) }
  })
}

export function buildDiffs(
  diffs: readonly DiffSeed[],
  register: TagRegister,
  seal: Seal
): DiffRecord[] {
  return diffs.map((diff) => {
    const entry = {
      id: randomUUID(),
      name: diff.name,
      createdAt: diff.createdAt,
      expiresAt: diff.expiresAt,
      from: diff.from ?? null,
      ['favorite']: diff.favorite === true,
      tags: register(diff.tags),
      sharedTo: []
    }
    return { ...entry, ...seal(JSON.stringify(diff.payload), diffBinding(entry)) }
  })
}
