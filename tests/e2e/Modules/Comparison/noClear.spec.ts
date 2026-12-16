import type { Page } from '@playwright/test'
import { expect, showPanel, test } from '../../Support/fixtures.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// A wrong first file could not be taken back from the screen showing it.
// Dropped, not typed: Chromium begins no native HTML5 drag from injected pointer input.
async function loadOneSide(page: Page): Promise<void> {
  await page.locator('.snippets-section .row[draggable="true"]').first().waitFor()
  await page.evaluate(() => {
    const row = document.querySelector('.snippets-section .row[draggable="true"]')
    const slot = document.querySelector('.start-surface')
    if (!row || !slot) throw new Error('no draggable snippet row or start surface')
    const transfer = new DataTransfer()
    row.dispatchEvent(new DragEvent('dragstart', { dataTransfer: transfer, bubbles: true }))
    slot.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true }))
    slot.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }))
  })
  await page.locator('.waiting').waitFor()
}

// Closing the tab abandons a comparison; a Clear in the empty pane wiped the loaded side too.
test('the waiting screen offers no Clear; the loaded side stays', async ({ page }) => {
  await loadOneSide(page)
  const waiting = page.locator('.waiting')
  await expect(waiting.locator('.wait-slot.open')).toBeVisible()
  await expect(waiting.getByRole('button', { name: /clear/i })).toHaveCount(0)
})

test('neither the toolbar nor the app menu carries Clear, and Cmd+K does nothing', async ({
  app,
  page
}) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('one')
  await page.getByPlaceholder('Paste or type the changed text').fill('two')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()

  await expect(page.locator('header.toolbar').getByRole('button', { name: /^Clear/ })).toHaveCount(
    0
  )
  await page.keyboard.press('ControlOrMeta+K')
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()

  const labels = await app.evaluate(({ Menu }) => {
    const labelsIn = (menu: Electron.Menu): string[] =>
      menu.items.flatMap((entry) => [
        entry.label,
        ...(entry.submenu ? labelsIn(entry.submenu) : [])
      ])
    const applicationMenu = Menu.getApplicationMenu()
    if (!applicationMenu) throw new Error('no application menu')
    return labelsIn(applicationMenu)
  })
  expect(labels).not.toContain('Clear')
})
