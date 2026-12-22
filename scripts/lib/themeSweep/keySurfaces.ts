import type { Locator, Page } from '@playwright/test'
import { SEPARATOR, TEXT } from './floors.ts'
import { showPanel } from './pageSteps.ts'
import { patchStore } from './storeEdits.ts'
import type { Surface } from './Surface.ts'

const keyDialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Share my public key' })

const shareKeyUnnamed: Surface = {
  name: 'share-key-unnamed',
  open: async (page) => {
    await patchStore(page, 'share', { isKeyDialogOpen: true })
    const dialog = keyDialog(page)
    await dialog.getByRole('textbox').fill('')
    await dialog.getByRole('button', { name: 'Copy', exact: true }).click()
    await dialog.locator('.key-name-hint .problem.invalid').waitFor()
  },
  close: async (page) => {
    await patchStore(page, 'share', { isKeyDialogOpen: false })
    await keyDialog(page).waitFor({ state: 'detached' })
  },
  probes: {
    'Add a name first': ['.dialog .key-name-hint .problem.invalid', TEXT],
    counter: ['.dialog .key-name-hint .count', TEXT]
  }
}

const keyRowMenu: Surface = {
  name: 'key-row-menu',
  open: async (page) => {
    await showPanel(page, 'keys')
    await page.locator('.keys-panel li.key').first().click({ button: 'right' })
    await page.locator('.rcm').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await page.locator('.rcm').waitFor({ state: 'detached' })
    await showPanel(page, 'home')
  },
  probes: {
    'menu item': ['.rcm .ctx-item:not(.danger)', TEXT],
    'Remove… on the menu': ['.rcm .ctx-item.danger', TEXT],
    'menu keyline': ['.rcm', SEPARATOR, 'border'],
    'key picture on its well': ['.keys-panel li.key .glyph-well', TEXT]
  }
}

export const KEY_SURFACES: readonly Surface[] = [shareKeyUnnamed, keyRowMenu]
