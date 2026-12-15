import type { ComputedRef, Ref } from 'vue'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import type { ConvertTool } from './ConvertTool'

interface Choosing {
  readonly results: ComputedRef<QuickLookRow[]>
  readonly convertTool: Ref<ConvertTool | null>
  readonly lastTool: Ref<ConvertTool | null>
  readonly toggleTools: () => void
  readonly startCompose: () => void
  // Whether the selected row opens in the launcher's own sheet.
  readonly canEdit: ComputedRef<boolean>
  readonly editCurrent: () => Promise<void>
  readonly openInMain: (row: QuickLookRow) => void
}

function openTool(choosing: Choosing, row: QuickLookRow): void {
  const tool = { id: row.id, name: row.name ?? '', panel: row.panel ?? '' }
  Object.assign(choosing.convertTool, { value: tool })
  Object.assign(choosing.lastTool, { value: tool })
}

// What choosing a row does: a tool opens in the launcher, the header
// folds the tools, the last row writes a new snippet, a snippet the
// launcher can show opens in its sheet, and anything else in the main
// window. Whether a snippet is edited here is asked of the selected row.
export function rowChooser(choosing: Choosing): (row: number) => void {
  const byKind: Partial<Record<QuickLookRow['kind'], (row: QuickLookRow) => void>> = {
    tools: () => {
      choosing.toggleTools()
    },
    create: () => {
      choosing.startCompose()
    },
    command: (row) => {
      openTool(choosing, row)
    }
  }
  return (place) => {
    const row = choosing.results.value[place]
    if (!row) return
    const chosen = byKind[row.kind]
    if (chosen) chosen(row)
    else if (row.kind === 'snippet' && choosing.canEdit.value) void choosing.editCurrent()
    else choosing.openInMain(row)
  }
}
