import type { Page } from '@playwright/test'
import { enterPasteMode, expect, openSettingsPage, test } from '../../Support/fixtures.ts'

// Main writes a backup off the back of a real store write; only a launch shows it.

async function saveKeptDiff(page: Page, name: string): Promise<void> {
  // The button toggles, so a second call must not switch paste mode back off.
  const left = page.getByPlaceholder('Paste or type the original text')
  if (!(await left.isVisible().catch(() => false))) {
    await enterPasteMode(page)
  }
  await left.fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
}

// The first-launch examples are a snippet save, so protection starts before the reader acts.
test('a store save takes a backup', async ({ page }) => {
  // The write lands off main's thread, and the backup follows it.
  await expect
    .poll(async () => (await page.evaluate(() => window.api.listBackups())).length)
    .toBeGreaterThan(0)
  const backups = await page.evaluate(() => window.api.listBackups())
  expect(backups[0]?.bytes).toBeGreaterThan(0)
  expect(backups[0]?.name).toMatch(/^diffbro-backup-\d{8}T\d{6}\.json$/)
})

test('the Storage pane offers it on by default, and can restore', async ({ page }) => {
  await saveKeptDiff(page, 'E2E restorable')
  await openSettingsPage(page, 'Storage')

  await expect(page.getByText('Back up automatically')).toBeVisible()
  const toggle = page
    .locator('.setting-toggle', { hasText: 'Back up automatically' })
    .locator('input')
  await expect(toggle).toBeChecked()

  await page
    .getByRole('button', { name: /^Restore / })
    .first()
    .click()
  await expect(page.getByText(/Anything saved since is lost/)).toBeVisible()
  await page.getByRole('button', { name: 'Replace them' }).click()
  await expect(page.getByText(/Restored \d+ diffs and \d+ snippets/)).toBeVisible()
})

test('the storage pane reports what backups cost and offers the age back', async ({ page }) => {
  await saveKeptDiff(page, 'Uses space')
  await openSettingsPage(page, 'Storage')

  const line = page.locator('.setting-note', { hasText: 'on disk' })
  await expect(line).toBeVisible()
  const shown = await line.innerText()
  expect(shown).toMatch(/\d+(\.\d+)?\s?(B|KB|MB)/)

  // Every backup was just written, so nothing is a week old and there is nothing to prune.
  const prune = page.locator('.prune')
  await expect(prune.locator('.seg-label')).toHaveText('Delete backups older than')
  await expect(prune.locator('.seg-label')).toHaveCSS('text-transform', 'none')
  await expect(prune.locator('.prune-none')).toHaveText('Nothing that old')
  await expect(prune.locator('.btn')).toHaveCount(0)

  // The segmented control is in both states and as tall as the button, so the row never moves.
  const heightOf = (selector: string): Promise<number> =>
    page.locator(selector).evaluate((box) => box.getBoundingClientRect().height)
  expect(await heightOf('.prune')).toBe(26)
  expect(await heightOf('.prune .seg')).toBe(26)
  await prune.getByRole('button', { name: '2 weeks' }).click()
  expect(await heightOf('.prune')).toBe(26)
})

// The handler takes an age, never a filename: a renderer that can name a file can name the wrong one.
test('the prune handler refuses an age it does not offer', async ({ page }) => {
  const refusals = await page.evaluate(async (): Promise<unknown[]> => [
    await window.api.pruneBackups(9999),
    await Promise.resolve<unknown>(Reflect.apply(window.api.pruneBackups, window.api, ['7'])),
    await window.api.pruneBackups(-1)
  ])
  for (const refusal of refusals) expect(refusal).toEqual({ ok: false, error: 'bad-request' })

  const kept = await page.evaluate(() => window.api.listBackups())
  expect(kept.length).toBeGreaterThan(0)
})
