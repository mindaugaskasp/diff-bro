import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import type { TagRegistry } from './tagRegistry.ts'

interface SnippetSeed {
  readonly name: string
  readonly content: string
  readonly language: string
  readonly tags: readonly string[]
}

interface DiffSeed {
  readonly name: string
  readonly createdAt: number
  readonly expiresAt: number | null
  readonly from?: string | null | undefined
  readonly tags: readonly string[]
  readonly payload: unknown
}

interface SealedBox {
  readonly iv: string
  readonly ['data']: string
}

interface SealContext {
  readonly page: Page
  readonly registry: TagRegistry
}

declare const window: {
  readonly api: { readonly vaultEncrypt: (plaintext: string, aad: string) => Promise<unknown> }
}

const SNIPPET_SPACING_MS = 3 * 3600_000
const FORMAT_TAGS: readonly string[] = ['json', 'xml', 'yaml', 'excel']

const fieldOf = (answer: object, key: string): unknown =>
  key in answer ? Reflect.get(answer, key) : undefined

function sealedBoxOf(answer: unknown): SealedBox {
  if (typeof answer !== 'object' || answer === null) throw new Error('vault key unavailable')
  const initVector = fieldOf(answer, 'iv')
  const sealed = fieldOf(answer, 'data')
  if (typeof initVector === 'string' && typeof sealed === 'string')
    return { iv: initVector, ['data']: sealed }
  throw new Error(`vault key unavailable: ${String(fieldOf(answer, 'error'))}`)
}

const isFavorite = (seed: object): boolean => fieldOf(seed, 'favorite') === true

async function sealText(page: Page, plaintext: string, aad: string): Promise<SealedBox> {
  const answer = await page.evaluate(
    (request): Promise<unknown> => window.api.vaultEncrypt(request.plaintext, request.aad),
    { plaintext, aad }
  )
  return sealedBoxOf(answer)
}

const formatTagOf = (language: string): string | null =>
  language && language !== 'auto' && language !== 'plaintext' ? language : null

async function snippetEntry(
  context: SealContext,
  seed: SnippetSeed,
  createdAt: number
): Promise<object> {
  const id = randomUUID()
  const aadSalt = randomUUID()
  const box = await sealText(context.page, seed.content, [id, aadSalt, createdAt].join('|'))
  const formatTag = formatTagOf(seed.language)
  return {
    id,
    aadSalt,
    name: seed.name,
    createdAt,
    language: seed.language,
    detected: seed.language,
    favorite: isFavorite(seed),
    tags: context.registry.registerTags(formatTag ? [formatTag, ...seed.tags] : seed.tags),
    ...box
  }
}

async function diffEntry(context: SealContext, seed: DiffSeed): Promise<object> {
  const id = randomUUID()
  const from = seed.from ?? null
  const aad = [id, seed.createdAt, seed.expiresAt, from ?? ''].join('|')
  const box = await sealText(context.page, JSON.stringify(seed.payload), aad)
  return {
    id,
    name: seed.name,
    createdAt: seed.createdAt,
    expiresAt: seed.expiresAt,
    from,
    format: seed.tags.find((tag) => FORMAT_TAGS.includes(tag)) ?? null,
    favorite: isFavorite(seed),
    tags: context.registry.registerTags(seed.tags),
    ...box
  }
}

export async function sealSnippets(
  context: SealContext,
  seeds: readonly SnippetSeed[]
): Promise<object[]> {
  const entries: object[] = []
  let createdAt = Date.now()
  for (const seed of seeds) {
    entries.push(await snippetEntry(context, seed, createdAt))
    createdAt -= SNIPPET_SPACING_MS
  }
  return entries
}

export async function sealDiffs(
  context: SealContext,
  seeds: readonly DiffSeed[]
): Promise<object[]> {
  const entries: object[] = []
  for (const seed of seeds) entries.push(await diffEntry(context, seed))
  return entries
}
