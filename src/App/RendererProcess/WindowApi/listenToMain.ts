import type { ComparisonStore } from '../../../Modules/Comparison/renderer'

interface MainListeners {
  readonly comparison: Pick<ComparisonStore, 'openFromQuickLook' | 'markReading'>
  readonly runFromMenu: (action: string) => void
  readonly runCli: (launch: unknown) => unknown
}

// What main pushes to the window: a menu action, a launcher result, a terminal
// command, a file being read.
export function listenToMain({ comparison, runFromMenu, runCli }: MainListeners): void {
  window.api.onMenuAction((action) => {
    runFromMenu(action)
  })
  window.api.onQuickLookOpen((payload) => {
    void comparison.openFromQuickLook(payload)
  })
  window.api.onCliCommand((command) => {
    runCli(command)
  })
  window.api.onFileReading(() => {
    comparison.markReading()
  })
}
