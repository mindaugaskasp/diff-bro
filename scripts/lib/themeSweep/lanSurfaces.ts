import type { Page } from '@playwright/test'
import { DIM, TEXT } from './floors.ts'
import { clearComparison, closeSettingsDialog, compareTexts } from './pageSteps.ts'
import { callApi } from './rendererBridge.ts'
import { openNetworkPane } from './settingsPanes.ts'
import { patchStore } from './storeEdits.ts'
import type { Surface } from './Surface.ts'

const patchLan = (page: Page, patch: Readonly<Record<string, unknown>>): Promise<void> =>
  patchStore(page, 'lan', patch)

const NEARBY_PEERS = [
  { fp: 'b'.repeat(64), name: 'Ben Okafor', isTrusted: false, version: 2 },
  { fp: 'c'.repeat(64), name: 'Chen Liu', isTrusted: false, version: 1 }
]

const lanConfirm: Surface = {
  name: 'lan-confirm',
  open: async (page) => {
    const pairing = { id: 'x', role: 'holder', stage: 'confirm', name: 'Ana', confirm: '4F7K' }
    await patchLan(page, { pairing: { ...pairing, expiresAt: Date.now() + 100_000 } })
    await page.getByTestId('lan-confirm-code').waitFor()
  },
  close: async (page) => {
    await patchLan(page, { pairing: null })
    await page.getByTestId('lan-confirm-code').waitFor({ state: 'detached' })
  },
  probes: {
    'confirm code': ['[data-testid="lan-confirm-code"] .code', TEXT],
    note: ['.show-code .dialog-note', TEXT]
  }
}

const lanAddCode: Surface = {
  name: 'lan-add-code',
  open: async (page) => {
    const pairing = { id: 'x', role: 'adder', stage: 'enter-code', fp: 'b'.repeat(64), name: 'A' }
    await patchLan(page, { pairing })
    await page.getByTestId('lan-code-input').fill('k7m')
    await page.locator('.code-boxes:focus-within .code-cell.is-next').waitFor()
  },
  close: async (page) => {
    await patchLan(page, { pairing: null })
    await page.getByTestId('lan-code-input').waitFor({ state: 'detached' })
  },
  probes: {
    'typed character': ['.code-boxes .code-cell', TEXT],
    'empty box edge': ['.code-group:last-child .code-cell:last-child', DIM, 'border'],
    'next box outline': ['.code-boxes:focus-within .code-cell.is-next', DIM, 'border']
  }
}

const shareNearby: Surface = {
  name: 'share-nearby',
  open: async (page) => {
    await compareTexts(page, 'a\n', 'b\n')
    await page.getByRole('button', { name: 'Share', exact: true }).click()
    const save = page.getByRole('dialog', { name: 'Share diff — step 1 of 2: save it' })
    await save.getByRole('button', { name: 'Next: choose recipient' }).click()
    await patchLan(page, { isEnabled: true, isOnline: true, peers: NEARBY_PEERS })
    await page.getByTestId('share-nearby').waitFor()
    await page.locator('.recipients .recipient').first().getByRole('checkbox').check()
    await page.locator('.dialog-actions').getByRole('button', { name: 'Send now' }).click()
    await page.locator('.share-reason:not(:empty)').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await page.getByTestId('share-nearby').waitFor({ state: 'detached' })
    await clearComparison(page)
  },
  probes: {
    heading: ['.nearby-head', TEXT],
    name: ['.nearby-row:not(.off) .rc-name', TEXT],
    'needs update': ['.nearby-row.off .rc-net', DIM],
    'recipient name': ['.recipients .recipient .rc-name', TEXT],
    'recipient status': ['.recipients .recipient .rc-net:not(.on)', TEXT],
    'why a way out cannot go': ['.share-reason', TEXT]
  }
}

const settingsNetwork: Surface = {
  name: 'settings-network',
  open: async (page) => {
    await openNetworkPane(page)
    await page.locator('.network-settings').waitFor()
  },
  close: closeSettingsDialog,
  probes: {
    'switch label': ['.network-settings .setting-toggle', TEXT],
    'switch note': ['.network-settings .setting-note', TEXT],
    'name field': ['.network-settings .name-row input', TEXT]
  }
}

const lanBellEmpty: Surface = {
  name: 'lan-bell-empty',
  open: async (page) => {
    await callApi(page, 'updateSharing', { hasPopups: false })
    await page.getByTestId('lan-bell').click()
    await page.locator('.notifications').waitFor()
  },
  close: async (page) => {
    await page.mouse.click(5, 300)
    await page.locator('.notifications').waitFor({ state: 'detached' })
    await callApi(page, 'updateSharing', { hasPopups: true })
  },
  probes: {
    'list title': ['.notifications .title', TEXT],
    'popups off': ['.notifications .meta', TEXT],
    'nothing waiting': ['.notifications .empty', TEXT]
  }
}

export const LAN_SURFACES: readonly Surface[] = [
  lanConfirm,
  lanAddCode,
  shareNearby,
  settingsNetwork,
  lanBellEmpty
]
