import type { TagMeta, TagRegistry } from '../Tag/TagRegistry'

function metaOf(kept: unknown): TagMeta | null {
  if (typeof kept !== 'object' || kept === null) return null
  const color: unknown = Reflect.get(kept, 'color')
  const rank: unknown = Reflect.get(kept, 'rank')
  return typeof color === 'string' && typeof rank === 'number' ? { color, rank } : null
}

// The registry as a file held it: a tag whose colour or rank is not one is
// passed over.
export function keptRegistry(stored: object): TagRegistry {
  const registry: TagRegistry = {}
  for (const [name, kept] of Object.entries(stored)) {
    const meta = metaOf(kept)
    if (meta) registry[name] = meta
  }
  return registry
}
