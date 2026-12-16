import { DIM, TEXT } from './floors.ts'
import { clearComparison, closeSettingsDialog, compareTexts, showPanel } from './pageSteps.ts'
import { closeRunPane, openRunGutter, openRunPane } from './runSteps.ts'
import { enablePythonInSettings, openLanguagesPane } from './settingsPanes.ts'
import type { Surface } from './Surface.ts'

const saveDiffInsecure: Surface = {
  name: 'save-diff-insecure',
  open: async (page) => {
    await compareTexts(page, 'a\n', 'b\n')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const dlg = page.getByRole('dialog', { name: 'Save diff' })
    await dlg.getByRole('checkbox', { name: /Secure/ }).uncheck()
  },
  close: async (page) => {
    const dlg = page.getByRole('dialog', { name: 'Save diff' })
    await dlg.getByRole('button', { name: 'Cancel' }).click()
    await dlg.waitFor({ state: 'detached' })
    await clearComparison(page)
  },
  probes: {
    'expiry, disabled': ['.dialog select:disabled', DIM],
    note: ['.secure-note span:not(.off)', TEXT]
  }
}

const sidebarNotice: Surface = {
  name: 'sidebar-notice',
  open: async (page) => {
    await showPanel(page, 'snippets')
    const row = page.locator('li.row', { hasText: 'Example — Mermaid diagram' }).first()
    await row.hover()
    await row.getByRole('button', { name: 'Copy to clipboard' }).click()
    await page.locator('.sidebar-notice').waitFor()
  },
  close: async (page) => {
    await page.mouse.move(0, 0)
    await page.locator('.sidebar-notice').waitFor({ state: 'detached' })
  },
  probes: { notice: ['.sidebar-notice', TEXT] }
}

const menuStrip: Surface = {
  name: 'menu-strip',
  open: async (page) => {
    await page.locator('.menubar').getByRole('button', { name: 'File', exact: true }).click()
    await page.locator('.menubar .dropdown').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await page.locator('.menubar .dropdown').waitFor({ state: 'detached' })
  },
  probes: {
    'menu name': ['.menubar .btn:not(.active)', TEXT],
    'open menu name': ['.menubar .btn.active', TEXT]
  }
}

const settingsLanguages: Surface = {
  name: 'settings-languages',
  open: async (page) => {
    await openLanguagesPane(page)
    await page.locator('.lang-row.is-off').first().waitFor()
  },
  close: closeSettingsDialog,
  probes: {
    'language name': ['.lang-row .setting-toggle', TEXT],
    'program path field, off': ['.lang-row.is-off .lang-path', TEXT],
    'Browse…, off': ['.lang-row.is-off .lang-browse', TEXT],
    'stop after label': ['.lang-row .lang-limit', TEXT],
    'stop after minutes': ['.lang-row .lang-minutes', TEXT]
  }
}

const settingsProgramMenu: Surface = {
  name: 'settings-program-menu',
  open: async (page, { app }) => {
    const { pythonRow } = await enablePythonInSettings(page, app)
    await pythonRow.getByRole('button', { name: 'Found on this computer' }).click()
    await page.locator('.program-menu').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await page.locator('.program-menu').waitFor({ state: 'detached' })
    await closeSettingsDialog(page)
  },
  probes: {
    'program path field, on': ['.lang-row:not(.is-off) .lang-path', TEXT],
    'version in the field': ['.lang-row:not(.is-off) .lang-version', TEXT],
    chevron: ['.lang-row:not(.is-off) .lang-chevron', DIM],
    'found version': ['.program-menu .popover-row .version', TEXT],
    'found path': ['.program-menu .popover-row .path', TEXT],
    'Find again': ['.program-menu .popover-row[role="menuitem"]', TEXT],
    'current mark': ['.program-menu .mark.is-current', DIM]
  }
}

const runPane: Surface = {
  name: 'run-pane',
  open: openRunPane,
  close: closeRunPane,
  probes: {
    output: ['.run-out', TEXT],
    'error text': ['.run-err', TEXT],
    details: ['.run-details', TEXT],
    'state word': ['.run-state', TEXT],
    'failed icon': ['.run-state.failed svg', DIM]
  }
}

const runGutter: Surface = {
  name: 'run-gutter',
  open: openRunGutter,
  close: async (page) => {
    await page.mouse.move(0, 0)
    await closeRunPane(page)
  },
  probes: { 'play icon': ['.run-gutter svg', DIM] }
}

export const RUN_SURFACES: readonly Surface[] = [
  saveDiffInsecure,
  sidebarNotice,
  menuStrip,
  settingsLanguages,
  settingsProgramMenu,
  runPane,
  runGutter
]
