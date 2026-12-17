import type { Locator, Page } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, freshProfileDir, showPanel, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

// D5 and D10 of the fourth 2026-12-17 audit.
const withKeys = test.extend({
  profileDir: async ({ isFreshInstall }, use) => {
    const dir = freshProfileDir({ isFreshInstall })
    const keys = ['Ana', 'Ben', 'Chen', 'Dana', 'Eli'].map((label) => ({
      fingerprint: randomBytes(16).toString('hex'),
      label,
      sign: 'c2lnbg==',
      box: 'Ym94'
    }))
    writeFileSync(join(dir, 'trusted-keys.json'), JSON.stringify(keys))
    await use(dir)
    rmSync(dir, { force: true, recursive: true })
  }
})

const search = (page: Page): Locator => page.locator('.usb-top input[type="search"]')
const innerHeight = (locator: Locator): Promise<number> =>
  locator.evaluate((element) => element.clientHeight)

withKeys('the Diffs and Snippets headers are no taller than the Keys header', async ({ page }) => {
  await showPanel(page, 'keys')
  const keys = (await boxOf(page.locator('.trusted-head'))).height
  for (const [panel, head] of [
    ['diffs', '.diffs-panel .section-head'],
    ['snippets', '.snippets-section .section-head']
  ] as const) {
    await showPanel(page, panel)
    expect(await innerHeight(page.locator(head)), panel).toBeLessThanOrEqual(Math.ceil(keys))
  }
})

withKeys('the Keys count is the chip the other panels use', async ({ page }) => {
  await showPanel(page, 'keys')
  const chip = page.locator('.trusted-head .count-chip')
  await expect(chip).toHaveText('5')
  const keysChip = await boxOf(chip)
  await showPanel(page, 'snippets')
  const other = await boxOf(page.locator('.snippets-section .section-head .count-chip'))
  expect(keysChip.height).toBe(other.height)
})

withKeys('a Keys search with no match offers Clear search', async ({ page }) => {
  await showPanel(page, 'keys')
  await search(page).fill('zzzz')
  const none = page.locator('.keys-panel .no-matches')
  await expect(none).toContainText('No matches')
  await expect(page.locator('.keys-panel li.key')).toHaveCount(0)
  await none.getByRole('button', { name: 'Clear search' }).click()
  await expect(search(page)).toHaveValue('')
  await expect(page.locator('.keys-panel li.key')).toHaveCount(5)
})

test('the Tools panel has one search control, as wide as its row', async ({ page }) => {
  await showPanel(page, 'tools')
  const row = page.locator('.usb-find')
  await expect(row.locator('input[type="search"]')).toHaveCount(1)
  await expect(row.getByRole('button')).toHaveCount(0)
  const field = await boxOf(row.locator('.field-search'))
  expect(Math.round(field.width)).toBe(Math.round((await boxOf(row)).width))
})
