import type { Page } from '@playwright/test'
import { MAX_TABS } from '../../../../src/Modules/Tabs/Domain/Capacity/maxTabs.ts'
import { expect, openMenu, openSettingsPage, saveSettings, test } from '../../Support/fixtures.ts'

// Opt-in, because a comparison evicted without being asked is work silently lost.
// Filling the strip through the UI is slow, and there is no faster honest way.
test.describe.configure({ timeout: 180_000 })

const tabCount = (page: Page): Promise<number> => page.locator('.diff-tabs .tab').count()

interface ComparisonOptions {
  readonly shouldSave?: boolean
  readonly left?: string
}

async function addComparison(
  page: Page,
  index: number,
  { shouldSave = false, left = `left ${String(index)}` }: ComparisonOptions = {}
): Promise<void> {
  if (index > 0) await openMenu(page, 'File', 'New Comparison')
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(`right ${String(index)}`)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  if (!shouldSave) return
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(`tab ${String(index)}`)
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(dialog).toBeHidden()
}

interface StripOptions {
  readonly shouldSave?: boolean
  readonly firstLeft?: string
}

async function fillStrip(
  page: Page,
  { shouldSave = false, firstLeft }: StripOptions = {}
): Promise<void> {
  for (let i = 0; i < MAX_TABS; i++) {
    const left = i === 0 && firstLeft !== undefined ? firstLeft : `left ${String(i)}`
    await addComparison(page, i, { shouldSave, left })
  }
  await expect.poll(() => tabCount(page)).toBe(MAX_TABS)
}

test('the full strip still refuses while the setting is off', async ({ page }) => {
  await fillStrip(page)
  await openMenu(page, 'File', 'New Comparison')
  expect(await tabCount(page)).toBe(MAX_TABS)
  await expect(page.locator('.notice, .toast').first()).toContainText(/close one first/i)
})

async function turnOn(page: Page): Promise<void> {
  await openSettingsPage(page, 'Storage')
  await page.getByRole('checkbox', { name: /close the oldest comparison/i }).check()
  await saveSettings(page)
}

// A saved comparison holds nothing to lose, so it goes without a word.
test('with it on, a disposable oldest tab just goes', async ({ page }) => {
  await turnOn(page)
  await fillStrip(page, { shouldSave: true })

  await openMenu(page, 'File', 'New Comparison')
  await expect(page.locator('.diff-tabs .tab').last()).toContainText('Untitled')
  expect(await tabCount(page)).toBe(MAX_TABS)
  await expect(page.getByRole('dialog', { name: 'Make room?' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'What are you comparing?' })).toBeVisible()
})

test('an oldest tab holding work asks first', async ({ page }) => {
  await turnOn(page)
  await fillStrip(page, { firstLeft: 'work in progress' })

  await openMenu(page, 'File', 'New Comparison')
  const dialog = page.getByRole('dialog', { name: 'Make room?' })
  await expect(dialog).toBeVisible()
  expect(await tabCount(page)).toBe(MAX_TABS)

  await dialog.getByRole('button', { name: 'Keep it open' }).click()
  await expect(dialog).toBeHidden()
  expect(await tabCount(page)).toBe(MAX_TABS)

  await openMenu(page, 'File', 'New Comparison')
  await page
    .getByRole('dialog', { name: 'Make room?' })
    .getByRole('button', { name: 'Close it and open' })
    .click()
  await expect.poll(() => tabCount(page)).toBe(MAX_TABS - 1)
  await expect(page.locator('.diff-tabs .tab', { hasText: 'work in progress' })).toHaveCount(0)
})
