import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { clipboardText } from '../../Support/clipboard.ts'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'
import { inStores } from '../../Support/dialogOpeners.ts'
import { keyRowMenu, pickKeyAction } from '../../Support/keyRows.ts'

const ANA = { fingerprint: 'a1b2c3d4e5f60718293a4b5c6d7e8f90', label: 'Ana' }
const BEN = { fingerprint: '0f1e2d3c4b5a69788796a5b4c3d2e1f0', label: 'Ben' }

function seededProfile(): string {
  const dir = freshProfileDir()
  const keys = [ANA, BEN].map((key) => ({ ...key, sign: 'c2lnbg==', box: 'Ym94' }))
  writeFileSync(join(dir, 'trusted-keys.json'), JSON.stringify(keys))
  return dir
}

test('a key row answers a right-click with the row menu, and has no × on hover', async () => {
  const dir = seededProfile()
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await showPanel(page, 'keys')
    const row = page.locator('.keys-panel li.key', { hasText: 'Ben' })
    await row.hover()
    await expect(row.locator('.key-acts, button.icon')).toHaveCount(0)

    await row.click({ button: 'right' })
    const menu = keyRowMenu(page)
    await expect(menu).toBeVisible()
    expect(await menu.locator('.ctx-label').allTextContents()).toEqual([
      'Rename',
      'Edit Email',
      'Copy Fingerprint',
      'Remove…'
    ])
    await expect(menu.locator('.ctx-item.danger')).toHaveText('Remove…')
    await expect(menu.locator('.ctx-sep + .ctx-item')).toHaveText('Remove…')

    await menu.getByRole('menuitem', { name: 'Copy Fingerprint' }).click()
    await expect(menu).toHaveCount(0)
    await expect.poll(() => clipboardText(app)).toBe(BEN.fingerprint)

    await pickKeyAction(page, row, 'Remove…')
    const confirm = page.getByRole('dialog', { name: 'Remove trusted key?' })
    await expect(confirm).toBeVisible()
    await expect(confirm).toContainText('Ben')
    await confirm.getByRole('button', { name: 'Remove' }).click()
    await expect(page.locator('.keys-panel li.key')).toHaveCount(1)
  } finally {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  }
})

test('Rename and Edit Email start the edit in place, with the field focused', async () => {
  const dir = seededProfile()
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await showPanel(page, 'keys')
    const panel = page.locator('.keys-panel')
    const editor = panel.locator('input.inline-edit')

    await pickKeyAction(page, panel.locator('li.key', { hasText: 'Ana' }), 'Rename')
    await expect(editor).toBeFocused()
    await expect(editor).toHaveValue('Ana')
    await editor.fill('Ana — desk')
    await editor.press('Enter')
    await expect(panel.getByText('Ana — desk', { exact: true })).toBeVisible()

    await pickKeyAction(page, panel.locator('li.key', { hasText: 'Ben' }), 'Edit Email')
    await expect(editor).toBeFocused()
    await editor.fill('ben@example.com')
    await editor.press('Enter')
    await expect(panel.getByText('ben@example.com', { exact: true })).toBeVisible()
  } finally {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  }
})

for (const opener of ['.label', '.mail']) {
  test(`editing through ${opener} moves nothing in the row or under it`, async () => {
    const dir = seededProfile()
    const app = await launchApp(dir)
    try {
      const page = await firstReadyPage(app)
      await showPanel(page, 'keys')
      const panel = page.locator('.keys-panel')
      const row = panel.locator('li.key').first()
      const still = [row, row.locator('.fp'), panel.locator('li.key').last()]
      const boxes = (): Promise<unknown> => Promise.all(still.map((shown) => boxOf(shown)))
      const atRest = await boxes()

      await row.locator(opener).click()
      await expect(row.locator('input.inline-edit')).toBeFocused()
      expect(await boxes()).toEqual(atRest)
    } finally {
      await app.close()
      rmSync(dir, { force: true, recursive: true })
    }
  })
}

// Shift+F10 is the platform's "open the context menu here".
test('the menu opens from the keyboard under its row, and Escape closes only the menu', async () => {
  const dir = seededProfile()
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await showPanel(page, 'keys')
    const row = page.locator('.keys-panel li.key', { hasText: 'Ana' })
    await row.locator('.label').focus()
    await page.keyboard.press('Shift+F10')
    const menu = keyRowMenu(page)
    await expect(menu).toBeVisible()
    const [rowBox, menuBox] = await Promise.all([row.boundingBox(), menu.boundingBox()])
    expect(menuBox?.y ?? 0).toBeGreaterThanOrEqual((rowBox?.y ?? 0) - 1)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(page.locator('.keys-panel')).toBeVisible()
  } finally {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  }
})

test('in the Trusted keys dialog a row fits with its picture, and its menu opens over the dialog', async () => {
  const dir = seededProfile()
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await inStores(page, `st('share').openTrusted()`)
    const dialog = page.getByRole('dialog', { name: 'Trusted keys' })
    const row = dialog.locator('li.key', { hasText: 'Ben' })
    await expect(row.locator('.identicon')).toBeVisible()
    expect(await row.evaluate((shown) => shown.scrollWidth - shown.clientWidth)).toBe(0)

    await row.click({ button: 'right' })
    const menu = keyRowMenu(page)
    await expect(menu).toBeVisible()
    const isOnTop = await menu.evaluate((shown) => {
      const { x, y, width, height } = shown.getBoundingClientRect()
      return shown.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    })
    expect(isOnTop).toBe(true)

    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  } finally {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  }
})
