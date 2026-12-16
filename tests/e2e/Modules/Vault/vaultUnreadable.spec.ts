import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, firstReadyPage, freshProfileDir, launchApp, test } from '../../Support/fixtures.ts'

// The saved-diff twin of #300: a vault that no longer parses may still be recovered by hand.
const DAMAGED = '{ "entries": [ { "id": "d1", "name": "Release'

test('a vault that does not parse is never written over, and the window says so', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  const vault = join(dir, 'vault.json')
  writeFileSync(vault, DAMAGED)
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await page.getByRole('button', { name: 'Paste mode' }).click()
    await page.getByPlaceholder('Paste or type the original text').fill('one')
    await page.getByPlaceholder('Paste or type the changed text').fill('two')
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Save diff' })
    await dialog.getByLabel('Name', { exact: true }).fill('Written over')
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()

    const refused = page.getByText('Can’t read the saved diffs, so this change isn’t saved.')
    await expect(refused.or(page.getByText(/^Saved —/)).first()).toBeVisible()
    expect(readFileSync(vault, 'utf8')).toBe(DAMAGED)
    await expect(refused).toBeVisible()
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
