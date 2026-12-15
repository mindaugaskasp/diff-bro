// One package a lockfile pins. A name can be installed at more than one
// version at once.
export interface LockPackage {
  readonly name: string
  readonly version: string
  // The manifest asked for it; it did not merely come along.
  readonly isDirect: boolean
  readonly isDev: boolean
  readonly license: string
  readonly resolved: string
}

// A lockfile as the dependency set it describes, whatever it was written in.
export interface ParsedLock {
  readonly packages: LockPackage[]
  // The file says which packages were asked for.
  readonly hasDirectSplit: boolean
}

export interface Lock extends ParsedLock {
  readonly kind: string
  // It held more entries than a dependency list is read as.
  readonly isTruncated: boolean
}

// YAML is parsed by the app's own parser, handed in with the limit that
// keeps an alias bomb from expanding.
export type YamlParser = (text: string, limits: { readonly maxAliasCount: number }) => unknown
