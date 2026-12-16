import { chmodSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, firstReadyPage, freshProfileDir, launchApp, test } from '../../Support/fixtures.ts'

const EMPTY = '{"entries":[]}'

// Main's failed write was answered and never read: the window said "Saved" and the diff
// was gone at the next launch.
test('a save the data folder refuses is said to have failed', async () => {
  const dir = freshProfileDir()
  const vault = join(dir, 'vault.json')
  writeFileSync(vault, EMPTY)
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    chmodSync(dir, 0o555)
    await page.getByRole('button', { name: 'Paste mode' }).click()
    await page.getByPlaceholder('Paste or type the original text').fill('one')
    await page.getByPlaceholder('Paste or type the changed text').fill('two')
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Save diff' })
    await dialog.getByLabel('Name', { exact: true }).fill('Kept')
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()

    await expect(page.getByText('Couldn’t save that change to the data folder.')).toBeVisible()
    expect(readFileSync(vault, 'utf8')).toBe(EMPTY)
  } finally {
    chmodSync(dir, 0o755)
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
