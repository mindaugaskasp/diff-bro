import type { ElectronApplication } from '@playwright/test'

// The OS clipboard as main reads it; a copy lands asynchronously, so poll it.
export const clipboardText = (app: ElectronApplication): Promise<string> =>
  app.evaluate(({ clipboard }) => clipboard.readText())
