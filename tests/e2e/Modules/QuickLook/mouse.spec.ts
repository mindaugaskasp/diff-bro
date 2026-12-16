import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { expect, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

skipUnlessWindowsMayShow('summons Quick Look')

// A click on a row only selected it, so the pointer was a dead end; one click now does what ↵ does.
const EXAMPLE = 'Example — Mermaid diagram'
// Not its v2, whose name starts the same.
const EXAMPLE_ROW = /Example — Mermaid diagram(?!, v2)/

async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql-input')).toBeVisible()
  return launcher
}

const toolsFold = (launcher: Page): Locator =>
  launcher.locator('.ql-res.section', { hasText: 'Tools' })

const launcherRow = (launcher: Page, name: string | RegExp): Locator =>
  launcher.locator('.ql-res:not(.ql-res-create)', { hasText: name })

test('one click opens the Tools section and then a tool', async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.locator('.ql-shelf').click()
  await toolsFold(launcher).click()
  await expect(launcher.locator('.ql-res.sub').first()).toBeVisible()

  await launcher.locator('.ql-input').fill('base64')
  await launcherRow(launcher, 'Base64').click()
  await expect(launcher.locator('.qc-name')).toHaveText('Base64')
})

test('one click on the create row opens the compose panel', async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.locator('.ql-input').fill('Clicked into being')
  await launcher.locator('.ql-res-create').click()
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-compose-name')).toHaveValue('Clicked into being')
})

test('one click on a snippet hands it to the main window', async ({ app, page }) => {
  await expect(page.getByText(EXAMPLE, { exact: true })).toBeVisible()
  const launcher = await summon(app, page)

  await launcher.locator('.ql-input').fill('Mermaid')
  await launcherRow(launcher, EXAMPLE_ROW).click()

  const opened = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(opened).toBeVisible()
  await expect(opened.getByPlaceholder('Snippet name…')).toHaveValue(EXAMPLE)
})

// Double-click was the old activator, so it arrives out of habit; acting on both clicks shut the section again.
test('a double-click opens a row once, not twice', async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.locator('.ql-shelf').click()
  await toolsFold(launcher).dblclick()
  await expect(launcher.locator('.ql-res.sub').first()).toBeVisible()

  await launcher.locator('.ql-input').fill('Doubled into being')
  await launcher.locator('.ql-res-create').dblclick()
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-compose-name')).toHaveValue('Doubled into being')
})
