import type { AppMenuEntry } from '../AppMenu/AppMenuEntry'
import type { AppMenuSection } from '../AppMenu/AppMenuSection'

// One command of the palette: a menu leaf, its submenu labels folded into its name.
export interface PaletteCommand {
  readonly name: string
  readonly group: string
  readonly keys: string
  readonly aliases: readonly string[]
  readonly run: () => void
}

interface Walk {
  readonly group: string
  readonly prefix: string
  readonly found: PaletteCommand[]
}

const isSkipped = (entry: AppMenuEntry): boolean =>
  entry.sep === true || entry.paletteHidden === true

const nameIn = (prefix: string, entry: AppMenuEntry): string => {
  const label = entry.label ?? ''
  return prefix === '' ? label : `${prefix} · ${label}`
}

const searchedBy = (entry: AppMenuEntry): Pick<PaletteCommand, 'keys' | 'aliases'> => ({
  keys: entry.keys ?? '',
  aliases: entry.aliases ?? []
})

function walk(entries: readonly AppMenuEntry[] | undefined, walking: Walk): void {
  for (const entry of (entries ?? []).filter((candidate) => !isSkipped(candidate))) {
    const name = nameIn(walking.prefix, entry)
    if (Array.isArray(entry.items)) walk(entry.items, { ...walking, prefix: name })
    else if (typeof entry.run === 'function')
      walking.found.push({ name, group: walking.group, ...searchedBy(entry), run: entry.run })
  }
}

// The menu tree as the palette searches it: separators and headers dropped.
export function flattenCommands(
  sections: readonly AppMenuSection[] | null | undefined
): PaletteCommand[] {
  const found: PaletteCommand[] = []
  for (const section of sections ?? [])
    walk(section.items, { group: section.label, prefix: '', found })
  return found
}
