import type { ElectronApplication } from '@playwright/test'
import { enterPasteMode, expect, showPanel, test } from '../../Support/fixtures.ts'

async function captureReveals(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ shell }) => {
    const shown: string[] = []
    Reflect.set(globalThis, '__revealed', shown)
    Object.assign(shell, {
      showItemInFolder: (path: string): void => {
        shown.push(path)
      }
    })
  })
}

const revealedPaths = (app: ElectronApplication): Promise<string[]> =>
  app.evaluate(() => {
    const shown: unknown = Reflect.get(globalThis, '__revealed')
    return Array.isArray(shown)
      ? shown.filter((path): path is string => typeof path === 'string')
      : []
  })

test('the Snippets panel menu reveals the encrypted snippet store, and no row does', async ({
  app,
  page
}) => {
  await captureReveals(app)
  await showPanel(page, 'snippets')
  const row = page.locator('.snippets-section .row').first()
  await row.hover()
  await expect(row.getByRole('button', { name: 'Show in folder' })).toHaveCount(0)
  await row.click({ button: 'right' })
  await expect(page.getByRole('menu', { name: 'Row actions' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: /Show in folder/i })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Snippet library actions' }).click()
  await page.getByRole('menuitem', { name: 'Show in folder' }).click()

  await expect.poll(() => revealedPaths(app)).toHaveLength(1)
  expect((await revealedPaths(app))[0]).toMatch(/[\\/]snippets\.json$/)
})

test('a saved diff row’s menu reveals the encrypted vault store', async ({ app, page }) => {
  await captureReveals(app)
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill('kept')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()

  const row = page.locator('li.diff', { hasText: 'kept' })
  await row.click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Show in Folder' }).click()

  await expect.poll(() => revealedPaths(app)).toHaveLength(1)
  expect((await revealedPaths(app))[0]).toMatch(/[\\/]vault\.json$/)
})

test('main refuses to reveal anything but the two stores', async ({ app, page }) => {
  await captureReveals(app)
  for (const name of ['settings', '../vault', '/etc/passwd']) {
    expect(
      await page.evaluate(
        // @ts-expect-error main must refuse a store name the bridge's type rules out
        (store: string) => window.api.storeReveal(store),
        name
      )
    ).toEqual({ error: 'unknown-store' })
  }
  expect(await revealedPaths(app)).toEqual([])
})
