import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { z } from '../../../src/Shared/Kernel/z.ts'
import type { ProfileFile } from './workerPorts.ts'

const EntrySchema = z.looseObject({ tags: z.array(z.string()).optional() })
const TagSchema = z.looseObject({})

const StoreSchema = z.looseObject({
  tags: z.record(z.string(), TagSchema).optional(),
  entries: z.array(EntrySchema).optional()
})

export type StoredEntry = z.infer<typeof EntrySchema>
export type TagRegistry = Record<string, z.infer<typeof TagSchema>>
export type LibraryStore = z.infer<typeof StoreSchema>

export interface StoreContents {
  readonly tags?: TagRegistry
  readonly entries: readonly object[]
}

export interface LibraryStores {
  readonly snippetStore: LibraryStore
  readonly vaultStore: LibraryStore
}

const MAX_TAG_LENGTH = 40
const MAX_TAGS = 20

// A store that does not parse is refused rather than written over.
export function storeAt(profileFile: ProfileFile, name: string): LibraryStore {
  const path = profileFile(`${name}.json`)
  if (!existsSync(path)) return {}
  const stored: unknown = JSON.parse(readFileSync(path, 'utf-8'))
  const parsed = StoreSchema.safeParse(stored ?? {})
  if (!parsed.success) throw new Error(`${name}.json does not parse; it was left as it is`)
  return parsed.data
}

export function putStore(profileFile: ProfileFile, name: string, contents: StoreContents): void {
  writeFileSync(profileFile(`${name}.json`), JSON.stringify(contents), { mode: 0o600 })
}

export const notSeeded = (
  entries: readonly StoredEntry[] | undefined,
  seedTag: string
): StoredEntry[] => (entries ?? []).filter((entry) => !(entry.tags ?? []).includes(seedTag))

const tagName = (raw: string): string => raw.trim().toLowerCase().slice(0, MAX_TAG_LENGTH)

export interface TagRegistrar {
  readonly registry: TagRegistry
  readonly register: (names: readonly string[]) => string[]
}

// Close enough to the snippet store's own tag registration for a fixture.
export function tagRegistrar(initial: TagRegistry, palette: readonly string[]): TagRegistrar {
  const registry: TagRegistry = { ...initial }
  let rank = Object.keys(registry).length
  const registerOne = (name: string): void => {
    if (name in registry) return
    rank += 1
    registry[name] = { color: palette[Object.keys(registry).length % palette.length], rank }
  }
  const register = (names: readonly string[]): string[] => {
    const kept: string[] = []
    for (const name of names.map(tagName)) {
      if (!name || kept.includes(name) || kept.length >= MAX_TAGS) continue
      registerOne(name)
      kept.push(name)
    }
    return kept
  }
  return { registry, register }
}
