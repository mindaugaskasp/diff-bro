import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { openSettingsPage } from './pageSteps.ts'

export const openLanguagesPane = (page: Page): Promise<Locator> =>
  openSettingsPage(page, 'Integrations', 'Languages')
export const openClaudePane = (page: Page): Promise<Locator> =>
  openSettingsPage(page, 'Integrations', 'Claude')
export const openNetworkPane = (page: Page): Promise<Locator> =>
  openSettingsPage(page, 'Integrations', 'Network')

export interface PythonPane {
  readonly settings: Locator
  readonly pythonRow: Locator
}

export async function enablePythonInSettings(
  page: Page,
  app: ElectronApplication
): Promise<PythonPane> {
  const python = execFileSync('/bin/sh', ['-c', 'command -v python3']).toString().trim()
  await app.evaluate((electron, path) => {
    Object.assign(electron.dialog, {
      showMessageBox: () => Promise.resolve({ response: 1 }),
      showOpenDialog: () => Promise.resolve({ canceled: false, filePaths: [path] })
    })
  }, python)
  const settings = await openLanguagesPane(page)
  const pythonRow = settings.locator('.lang-row', { hasText: 'Python' })
  if (!(await pythonRow.getByRole('checkbox').isChecked()))
    await pythonRow.getByRole('checkbox').click()
  await settings.locator('.lang-row:not(.is-off) .lang-version').waitFor()
  return { settings, pythonRow }
}
