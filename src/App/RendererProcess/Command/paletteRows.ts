import { TOOLS, toolPaletteItems } from '../../../Modules/TextTools/renderer'
import { rankedMatches } from '../../../Shared/Ui/Search/rankedMatches'
import type { PaletteCommand } from './flattenCommands'

type Tool = (typeof TOOLS)[number]

// One row of the command palette, a menu command or a tool.
export interface PaletteRow {
  readonly key: string
  readonly name: string
  readonly group: string
  readonly keys: string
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
    icon: tool.icon,
    kind: source.translate(tool.kindKey),
    section: sectionKey === '' ? '' : source.translate(sectionKey),
    choose: (): void => {
      source.dispatch(tool.action)
    }
  }
}

// What the palette lists for a query. Unfiltered, the tools scope shows
// Recent above All tools; once typed into it ranks the plain registry, so a
// recent tool cannot match twice. Rows are named before they are ranked, so a
// query matches what the reader sees rather than a catalogue key.
export function paletteRows(query: string, source: PaletteSource): PaletteRow[] {
  if (!source.isTools) return rankedMatches(query, source.commands.map(commandRow))
  if (query.trim() !== '') {
    return rankedMatches(
      query,
      TOOLS.map((tool) => toolRow(tool, '', source))
    )
  }
  return toolPaletteItems(source.recentTools).map((tool) => toolRow(tool, tool.sectionKey, source))
}
