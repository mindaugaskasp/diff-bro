import type { Page } from '@playwright/test'
import { expect, openSettingsPage, test } from '../../Support/fixtures.ts'

// Main writes a backup off the back of a real store write; only a launch shows it.

async function saveKeptDiff(page: Page, name: string): Promise<void> {
  // The button toggles, so a second call must not switch paste mode back off.
  const left = page.getByPlaceholder('Paste or type the original text')
  if (!(await left.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Paste mode' }).click()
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
  const backups = await page.evaluate(() => window.api.listBackups())
  expect(backups.length).toBeGreaterThan(0)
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

  const line = page.locator('.hint', { hasText: 'on disk' })
  await expect(line).toBeVisible()
  const shown = await line.innerText()
  expect(shown).toMatch(/\d+(\.\d+)?\s?(B|KB|MB)/)

  // Every backup was just written, so nothing is a week old and there is nothing to prune.
  const prune = page.locator('.prune button.btn')
  await expect(prune).toHaveText('Nothing that old')
  await expect(prune).toBeDisabled()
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
