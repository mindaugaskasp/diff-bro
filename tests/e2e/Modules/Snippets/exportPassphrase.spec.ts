import type { Locator, Page } from '@playwright/test'
import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import {
  docActions,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openNewSnippet,
  showPanel,
  stubOpenDialog,
  stubSaveDialog,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

const PASSPHRASE = 'correct horse battery'

async function keepSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, 'kubectl rollout restart deployment/api')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

async function askToExportAll(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Snippet library actions' }).click()
  await page.getByRole('menuitem', { name: /Export all snippets/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Export all snippets' })
  await expect(dialog).toBeVisible()
  return dialog
}

test('a new passphrase is typed twice before Export is offered', async ({ page }) => {
  await keepSnippet(page, 'Restart api')
  const dialog = await askToExportAll(page)
  const passphrase = dialog.getByLabel('Passphrase', { exact: true })
  const repeated = dialog.getByLabel('Repeat passphrase', { exact: true })
  const exportIt = dialog.getByRole('button', { name: 'Export', exact: true })

  await expect(passphrase).toBeFocused()
  await expect(dialog).toContainText("You'll need this passphrase to import the file.")
  await passphrase.fill(PASSPHRASE)
  await expect(exportIt).toBeDisabled()
  await expect(dialog.getByRole('alert')).toHaveText('')
  const heightOf = (): Promise<number> =>
    dialog.evaluate((shown) => shown.getBoundingClientRect().height)
  const quiet = await heightOf()

  await repeated.fill('correct horse batery')
  await expect(dialog.getByRole('alert')).toHaveText("Passphrases don't match")
  expect(
    Math.abs((await heightOf()) - quiet),
    'the message has its line already'
  ).toBeLessThanOrEqual(1)
  await expect(exportIt).toBeDisabled()

  await repeated.fill(PASSPHRASE)
  await expect(dialog.getByRole('alert')).toHaveText('')
  await expect(exportIt).toBeEnabled()
})

test('the eye shows both fields and keeps the caret where it was', async ({ page }) => {
  await keepSnippet(page, 'Restart api')
  const dialog = await askToExportAll(page)
  const passphrase = dialog.getByLabel('Passphrase', { exact: true })
  const repeated = dialog.getByLabel('Repeat passphrase', { exact: true })
  await repeated.fill(PASSPHRASE)
  await passphrase.fill(PASSPHRASE)
  await passphrase.press('ArrowLeft')
  await expect(passphrase).toHaveAttribute('type', 'password')

  await dialog.getByRole('button', { name: 'Show passphrase' }).click()
  await expect(passphrase).toHaveAttribute('type', 'text')
  await expect(repeated).toHaveAttribute('type', 'text')
  await expect(passphrase).toHaveValue(PASSPHRASE)
  await expect(passphrase).toBeFocused()
  expect(await passphrase.evaluate((field: HTMLInputElement) => field.selectionStart)).toBe(
    PASSPHRASE.length - 1
  )

  const hide = dialog.getByRole('button', { name: 'Hide passphrase' })
  await expect(hide).toHaveAttribute('aria-pressed', 'true')
  await hide.click()
  await expect(passphrase).toHaveAttribute('type', 'password')
  await expect(repeated).toHaveAttribute('type', 'password')
})

test('the eye sits inside the right edge of its field', async ({ page }) => {
  await keepSnippet(page, 'Restart api')
  const dialog = await askToExportAll(page)
  const field = await dialog.getByLabel('Passphrase', { exact: true }).boundingBox()
  const eye = await dialog.getByRole('button', { name: 'Show passphrase' }).boundingBox()
  if (field === null || eye === null) throw new Error('the field or its eye is not drawn')
  expect(eye.x).toBeGreaterThan(field.x + field.width / 2)
  expect(eye.x + eye.width).toBeLessThanOrEqual(field.x + field.width)
  expect(eye.y).toBeGreaterThanOrEqual(field.y)
  expect(eye.y + eye.height).toBeLessThanOrEqual(field.y + field.height)
})

test('what was exported under a repeated passphrase imports on another install', async ({
  app,
  page,
  profileDir
}) => {
  const bundle = join(profileDir, 'bundle.diffbrosnip')
  const elsewhere = freshProfileDir()
  await keepSnippet(page, 'Restart api')
  await stubSaveDialog(app, bundle)
  const dialog = await askToExportAll(page)
  await dialog.getByLabel('Passphrase', { exact: true }).fill(PASSPHRASE)
  await dialog.getByLabel('Repeat passphrase', { exact: true }).fill(PASSPHRASE)
  await dialog.getByLabel('Repeat passphrase', { exact: true }).press('Enter')
  await expect(page.getByText(/^Exported to /)).toBeVisible()
  expect(existsSync(bundle)).toBe(true)

  const other = await launchApp(elsewhere)
  try {
    const otherPage = await firstReadyPage(other)
    await showPanel(otherPage, 'snippets')
    await stubOpenDialog(other, bundle)
    await otherPage.getByRole('button', { name: 'Snippet library actions' }).click()
    await otherPage.getByRole('menuitem', { name: /Import snippets/ }).click()
    const importing = otherPage.getByRole('dialog', { name: 'Import snippets' })
    await expect(importing.getByLabel('Repeat passphrase')).toHaveCount(0)
    await importing.getByLabel('Passphrase', { exact: true }).fill(PASSPHRASE)
    await importing.getByRole('button', { name: 'Import', exact: true }).click()
    await expect(otherPage.locator('li.row', { hasText: 'Restart api' })).toBeVisible()
  } finally {
    await other.close()
    rmSync(elsewhere, { recursive: true, force: true })
  }
})
