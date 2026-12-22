import type { ParsedLock } from './ParsedLock'
export interface Lock extends ParsedLock {
  readonly kind: string
  // It held more entries than a dependency list is read as.
  readonly isTruncated: boolean
}

// YAML is parsed by the app's own parser, handed in with the limit that
// keeps an alias bomb from expanding.
export type YamlParser = (text: string, limits: { readonly maxAliasCount: number }) => unknown
