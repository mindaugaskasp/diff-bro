import type { Ref } from 'vue'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import type { LauncherPorts } from './LauncherPorts'
import { rowChooser } from './rowChooser'
import { sheetOpener } from './sheetOpener'
import { summons } from './summons'
import type { launcherTools } from './launcherTools'
import type { useComposeSheet } from './useComposeSheet'
import type { useLauncherHandoff } from './useLauncherHandoff'
import type { useLauncherRows } from './useLauncherRows'

interface Acting {
  readonly ports: LauncherPorts
  readonly query: Ref<string>
  readonly rows: ReturnType<typeof useLauncherRows>
  readonly tools: ReturnType<typeof launcherTools>
  readonly compose: ReturnType<typeof useComposeSheet>
  readonly handoff: ReturnType<typeof useLauncherHandoff>
  readonly start: (hasWork: boolean) => void
}

interface Actions {
  choose: (row: number) => void
  open: (row: number) => void
  openFromSheet: () => Promise<void>
  startCompose: () => void
  keepAsSnippet: (content: string, language: string) => void
  // A summons of the launcher.
  refresh: () => void
}

// New sheets, never over a library that could not be read: a save would replace it.
function sheetStarters(acting: Acting): Pick<Actions, 'startCompose' | 'keepAsSnippet'> {
  const { rows, compose } = acting
  const isWritable = (): boolean => !rows.isLibraryUnreadable.value
  return {
    startCompose: (): void => {
      if (isWritable()) compose.open({ name: acting.query.value.trim() })
    },
    keepAsSnippet: (content, language): void => {
      if (!isWritable()) return
      acting.tools.exitConvert()
      compose.open({ content, language })
    }
  }
}

// What the launcher does with a row: choose it, open it in the main
// window, or write a new snippet named by the query.
export function launcherActions(acting: Acting): Actions {
  const { ports, rows, compose, handoff } = acting
  const openInMain = (row: QuickLookRow): void => {
    handoff.fadeOutThen(() => {
      ports.openInMain({ kind: row.kind, id: row.id })
    })
  }
  const { startCompose, keepAsSnippet } = sheetStarters(acting)
  return {
    startCompose,
    keepAsSnippet,
    choose: rowChooser({ ...rows, ...acting.tools, startCompose, ...compose, openInMain }),
    open: (place): void => {
      const row = rows.results.value[place]
      if (row?.kind === 'snippet') openInMain(row)
    },
    ...sheetOpener({ results: rows.results, compose, openInMain }),
    refresh: summons({
      ...acting,
      reload: ports.library.reload,
      unfade: handoff.reset,
      resets: [rows.reset]
    })
  }
}
