import { TOOLS, toolAliases, toolPaletteItems } from '../../../Modules/TextTools/renderer'
import { rankedMatches } from '../../../Shared/Ui/Search/rankedMatches'
import type { PaletteCommand } from './flattenCommands'

type Tool = (typeof TOOLS)[number]

// One row of the command palette, a menu command or a tool.
export interface PaletteRow {
  readonly key: string
  readonly name: string
  readonly group: string
  readonly keys: string
  // Found by a query, never drawn.
  readonly aliases: readonly string[]
  readonly icon: string
  readonly kind: string
  // The label over the row that opens a section, else empty.
  readonly section: string
  readonly choose: () => void
}

interface PaletteSource {
  readonly isTools: boolean
  readonly commands: readonly PaletteCommand[]
  readonly recentTools: readonly string[]
  readonly translate: (key: string) => string
  readonly dispatch: (action: string) => void
}

const commandRow = (command: PaletteCommand): PaletteRow => ({
  key: `${command.group}${command.name}`,
  name: command.name,
  group: command.group,
  keys: command.keys,
  aliases: command.aliases,
  icon: '',
  kind: '',
  section: '',
  choose: command.run
})

function toolRow(...[tool, sectionKey, source]: [Tool, string, PaletteSource]): PaletteRow {
  const name = source.translate(tool.nameKey)
  return {
    key: `${tool.id}${name}`,
    name,
    group: '',
    keys: '',
    aliases: toolAliases(tool, source.translate),
    icon: tool.icon,
    kind: source.translate(tool.kindKey),
    section: sectionKey === '' ? '' : source.translate(sectionKey),
    choose: (): void => {
      source.dispatch(tool.action)
    }
  }
}

// Each menu is named once, over its first command.
const underMenus = (rows: readonly PaletteRow[]): PaletteRow[] =>
  rows.map((row, place) => ({
    ...row,
    section: rows[place - 1]?.group === row.group ? '' : row.group
  }))

function commandRows(query: string, source: PaletteSource): PaletteRow[] {
  const rows = source.commands.map(commandRow)
  return query.trim() === '' ? underMenus(rows) : rankedMatches(query, rows)
}

// What the palette lists for a query. Unfiltered, commands stand under their
// menus; a typed query ranks them flat, each saying its menu beside it. Unfiltered, the tools scope shows
// Recent above All tools; once typed into it ranks the plain registry, so a
// recent tool cannot match twice. Rows are named before they are ranked, so a
// query matches what the reader sees rather than a catalogue key.
export function paletteRows(query: string, source: PaletteSource): PaletteRow[] {
  if (!source.isTools) return commandRows(query, source)
  if (query.trim() !== '') {
    return rankedMatches(
      query,
      TOOLS.map((tool) => toolRow(tool, '', source))
    )
  }
  return toolPaletteItems(source.recentTools).map((tool) => toolRow(tool, tool.sectionKey, source))
}
