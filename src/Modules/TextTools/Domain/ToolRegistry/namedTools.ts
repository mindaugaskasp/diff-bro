import type { Tool } from './Tool'

export type NamedTool<TTool extends Tool> = TTool & {
  readonly name: string
  readonly kind: string
}

// The translator is given, not imported: Domain has no Vue, and resolving both
// names here keeps every surface searching on the same words.
export function namedTools<TTool extends Tool>(
  rows: readonly TTool[],
  translate: (key: string) => string
): NamedTool<TTool>[] {
  return rows.map((tool) => ({
    ...tool,
    name: translate(tool.nameKey),
    kind: translate(tool.kindKey)
  }))
}
