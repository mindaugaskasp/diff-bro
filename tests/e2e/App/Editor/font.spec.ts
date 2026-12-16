import type { Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openSettings,
  saveSettings,
  showPanel,
  test
} from '../../Support/fixtures.ts'

const family = (locator: Locator): Promise<string> =>
  locator.evaluate((element) => getComputedStyle(element).fontFamily)

async function pickFirstInstalledFont(page: Page): Promise<string> {
  await openSettings(page)
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  const select = dialog.getByLabel('Editor font')
  const options = await select
    .locator('option')
    .evaluateAll((elements) =>
      elements.map((option) => (option instanceof HTMLOptionElement ? option.value : ''))
    )
  const chosen = options.find((option) => option !== '')
  expect(chosen, 'at least one installed monospace font').toBeTruthy()
  if (chosen === undefined) throw new Error('no installed monospace font')
  await select.selectOption(chosen)
  await expect(dialog.locator('.font-preview')).toHaveCSS('font-family', new RegExp(chosen))
  await saveSettings(page)
  return chosen
}

async function snippetLines(page: Page): Promise<Locator> {
  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
  const lines = page.locator('.snippet-doc:visible .editor .view-lines').first()
  await expect(lines).toBeVisible()
  return lines
}

test('the editor font chosen in Settings reaches the snippet editor', async ({ page }) => {
  const chosen = await pickFirstInstalledFont(page)
  const lines = await snippetLines(page)
  await expect.poll(() => family(lines)).toContain(chosen)
})

test('the editor font survives a relaunch', async () => {
  const dir = freshProfileDir()
  try {
    const first = await launchApp(dir)
    const chosen = await pickFirstInstalledFont(await firstReadyPage(first))
    await first.close()

    const second = await launchApp(dir)
    const lines = await snippetLines(await firstReadyPage(second))
    await expect.poll(() => family(lines)).toContain(chosen)
    await second.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
