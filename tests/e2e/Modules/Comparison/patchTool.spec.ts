import type { ElectronApplication } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  clickAppMenuItem,
  expect,
  openNewSnippet,
  paneLabel,
  snippetDoc,
  test
} from '../../Support/fixtures.ts'

const PATCH = '--- original\n+++ changed\n@@ -1,3 +1,3 @@\n a\n-b\n+B\n c\n'

async function applyPatch(app: ElectronApplication, dir: string): Promise<void> {
  mkdirSync(dir, { recursive: true })
  const original = join(dir, 'config.js')
  const patch = join(dir, 'change.patch')
  writeFileSync(original, 'a\nb\nc\n')
  writeFileSync(patch, PATCH)
  await app.evaluate(
    ({ dialog }, picks) => {
      const queue = [...picks]
      Object.assign(dialog, {
        showOpenDialog: async () => Promise.resolve({ canceled: false, filePaths: [queue.shift()] })
      })
    },
    [original, patch]
  )
  await clickAppMenuItem(app, 'Apply Patch')
}

test('Patch opens beside an unsaved comparison and leaves it alone', async ({ app, page }, {
  outputDir
}) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('mine')
  await page.getByPlaceholder('Paste or type the changed text').fill('MINE')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()

  await applyPatch(app, outputDir)

  await expect(paneLabel(page, 'right')).toContainText('config.js (patched)')
  await expect(page.locator('.diff-tabs .tab')).toHaveCount(2)
  await page.locator('.diff-tabs .tab').first().click()
  await expect(page.getByText('MINE').first()).toBeVisible()
})

test('Patch shows its comparison when a snippet is in front', async ({ app, page }, {
  outputDir
}) => {
  await openNewSnippet(page)
  await expect(snippetDoc(page)).toBeVisible()

  await applyPatch(app, outputDir)

  await expect(snippetDoc(page)).toHaveCount(0)
  await expect(paneLabel(page, 'right')).toContainText('config.js (patched)')
})
