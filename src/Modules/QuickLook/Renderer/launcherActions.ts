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
}

interface Actions {
  choose: (row: number) => void
  open: (row: number) => void
  openFromSheet: () => Promise<void>
  startCompose: () => void
  // A summons of the launcher.
  refresh: () => void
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
  const startCompose = (): void => {
    compose.open({ name: acting.query.value.trim() })
  }
  return {
    startCompose,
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
