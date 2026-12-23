import type { Locator, Page } from '@playwright/test'
import { DIM, HOVER_STEP, SEPARATOR, TEXT } from './floors.ts'
import { openWithFile } from './mergeLaunch.ts'
import { closeOpenedTabs } from './openedTabs.ts'
import { piniaStore } from './rendererBridge.ts'
import { openedFixtures } from './scratchRepos.ts'
import { patchStore } from './storeEdits.ts'
import type { ConfigBackupStore } from './storeShapes.ts'
import type { Surface } from './Surface.ts'

const toolDialog: Surface = {
  name: 'tool-dialog',
  open: async (page) => {
    await page.locator('.menubar').getByRole('menuitem', { name: 'Tools', exact: true }).click()
    await page.locator('.menubar .dropdown > .submenu', { hasText: 'Format' }).hover()
    // Scoped to the flyout: the loaded diff can also say "JSON".
    await page.locator('.dropdown .flyout').getByText('JSON', { exact: true }).click()
    await page.locator('.tt-desc').waitFor()
    await page.getByRole('dialog', { name: 'JSON' }).getByRole('textbox').first().fill('{"a":1}')
  },
  close: (page) => page.keyboard.press('Escape'),
  probes: {
    'tool description': ['.tt-desc', TEXT],
    'segment wash, hovered': ['.dialog .seg-opt:not(.on)', HOVER_STEP, 'step', 'hover'],
    'segment label, hovered': ['.dialog .seg-opt:not(.on)', TEXT, 'text', 'hover'],
    'input key': ['.tjs-in-field .syn-property', TEXT],
    'output key': ['.tjs-text .syn-property', TEXT],
    'output number': ['.tjs-text .syn-number', TEXT]
  }
}

const regexFlags: Surface = {
  name: 'regex-flags',
  open: async (page) => {
    await patchStore(page, 'ui', { textTool: 'regex' })
    await page.locator('.dialog .tre-flag.on').waitFor()
  },
  close: async (page) => {
    await patchStore(page, 'ui', { textTool: null })
    await page.locator('.dialog .tre').waitFor({ state: 'detached' })
  },
  probes: {
    'flag on': ['.dialog .tre-flag.on', TEXT],
    'flag letter, on': ['.dialog .tre-flag.on .tre-flag-key', TEXT],
    'flag off': ['.dialog .tre-flag:not(.on)', TEXT],
    'flag letter, off': ['.dialog .tre-flag:not(.on) .tre-flag-key', TEXT]
  }
}

const cryptDialog = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Encrypt / decrypt text' })

const cryptSwitch: Surface = {
  name: 'crypt-switch',
  open: async (page) => {
    await patchStore(page, 'ui', { showCryptDialog: true })
    await cryptDialog(page).getByLabel('Input').fill('attack at dawn')
  },
  close: async (page) => {
    await cryptDialog(page).getByLabel('Input').fill('')
    await page.keyboard.press('Escape')
    await cryptDialog(page).waitFor({ state: 'detached' })
  },
  probes: {
    'picked mode': ['.dialog .seg-opt.on', TEXT],
    'picked mode on its track': ['.dialog .seg-opt.on', HOVER_STEP, 'step'],
    'other mode': ['.dialog .seg-opt:not(.on)', TEXT],
    'mode wash, hovered': ['.dialog .seg-opt:not(.on)', HOVER_STEP, 'step', 'hover'],
    'mode label, hovered': ['.dialog .seg-opt:not(.on)', TEXT, 'text', 'hover'],
    'run label': ['.dialog-body .dialog-actions .btn-primary', TEXT]
  }
}

const backupDialog = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Back up configuration' })

async function openBackup(page: Page, repeated: string): Promise<void> {
  const backup = await piniaStore<ConfigBackupStore>(page, 'configBackup')
  await backup.evaluate((store) => {
    store.open('backup')
  })
  await backup.dispose()
  await backupDialog(page).getByLabel('Passphrase', { exact: true }).fill('correct horse battery')
  await backupDialog(page).getByLabel('Repeat passphrase', { exact: true }).fill(repeated)
}

async function closeBackup(page: Page): Promise<void> {
  await backupDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await backupDialog(page).waitFor({ state: 'detached' })
}

const dialogButtonRow: Surface = {
  name: 'dialog-button-row',
  open: (page) => openBackup(page, 'correct horse battery'),
  close: closeBackup,
  probes: {
    'cancel label': ['.dialog-actions .btn-ghost', TEXT],
    'cancel label, hovered': ['.dialog-actions .btn-ghost', TEXT, 'text', 'hover'],
    'primary label': ['.dialog-actions .btn-primary', TEXT]
  }
}

const passphraseMismatch: Surface = {
  name: 'passphrase-mismatch',
  open: (page) => openBackup(page, 'correct horse batery'),
  close: closeBackup,
  probes: {
    'field label': ['.passphrase-field label', DIM],
    eye: ['.passphrase-field .eye', DIM],
    'eye, hovered': ['.passphrase-field .eye', DIM, 'text', 'hover'],
    'mismatch message': ['.passphrase-field .issue', TEXT]
  }
}

const shortcutsDialog = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Keyboard shortcuts' })

const shortcutsFilter: Surface = {
  name: 'shortcuts-filter',
  open: async (page) => {
    await patchStore(page, 'ui', { showShortcutsDialog: true })
    await shortcutsDialog(page).getByRole('searchbox').fill('zzzz')
  },
  close: async (page) => {
    await patchStore(page, 'ui', { showShortcutsDialog: false })
    await shortcutsDialog(page).waitFor({ state: 'detached' })
  },
  probes: {
    'filter icon': ['.dialog .field-search svg', DIM],
    'filter text': ['.dialog .field-search input', TEXT],
    'no matches': ['.dialog .no-matches', TEXT]
  }
}

const openWithPrompt: Surface = {
  name: 'open-with-prompt',
  open: async (page, { profileDir }) => {
    const files = openedFixtures()
    await openWithFile(profileDir, files.first)
    await page.bringToFront()
    await page.locator('.es-opened').waitFor({ timeout: 20000 })
    await openWithFile(profileDir, files.second)
    await page.getByRole('dialog', { name: /^Compare with/ }).waitFor({ timeout: 20000 })
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await page.getByRole('dialog', { name: /^Compare with/ }).waitFor({ state: 'detached' })
    await closeOpenedTabs(page)
  },
  probes: {
    'opened-from line': ['.es-opened', TEXT],
    'prompt sentence': ['.dialog-note', TEXT],
    'side label': ['.owp-label', TEXT],
    'side name': ['.owp-name', TEXT],
    'side keyline': ['.owp-side', SEPARATOR, 'border']
  }
}

const imageDialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Export as image' })

// The waiting state alone: a real picture would put a still frame over the window.
const imageExportPending: Surface = {
  name: 'image-export-pending',
  open: async (page) => {
    await patchStore(page, 'imageExport', { isPending: true })
    await imageDialog(page).waitFor()
  },
  close: async (page) => {
    await patchStore(page, 'imageExport', { isPending: false })
    await imageDialog(page).waitFor({ state: 'detached' })
  },
  probes: {
    'pending line': ['.shot-frame .shot-status', TEXT],
    'well keyline': ['.shot', SEPARATOR, 'border']
  }
}

export const DIALOG_SURFACES: readonly Surface[] = [
  toolDialog,
  regexFlags,
  cryptSwitch,
  dialogButtonRow,
  passphraseMismatch,
  shortcutsFilter,
  openWithPrompt,
  imageExportPending
]
