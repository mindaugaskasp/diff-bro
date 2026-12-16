import type { Locator, Page } from '@playwright/test'
import { docActions, expect, openNewSnippet, test } from '../../Support/fixtures.ts'

// A {{today}} in a snippet name is resolved ONCE, at save: the unit tests own the
// token table, this the round trip through the encrypted store.

const pad = (part: number): string => String(part).padStart(2, '0')

const today = (): string => {
  const now = new Date()
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

// Typed, not pasted: under parallel workers a clipboard paste sometimes did not land.
async function newSnippet(page: Page, name: string): Promise<Locator> {
  await openNewSnippet(page)
  const dialog = page.getByRole('region', { name: 'New snippet' })
  await dialog.getByPlaceholder('Snippet name…').fill(name)
  await dialog.locator('.editor').click()
  await page.keyboard.type('some content')
  await expect(docActions(page).getByRole('button', { name: 'Save', exact: true })).toBeEnabled()
  return dialog
}

test('a templated name is resolved when the snippet is saved', async ({ page }) => {
  const dialog = await newSnippet(page, 'Standup {{today}}')

  await expect(dialog.locator('.name-templates .preview')).toContainText(`Standup ${today()}`)

  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(dialog).toBeHidden()

  await expect(
    page.locator('.snippets-section .row', { hasText: `Standup ${today()}` })
  ).toHaveCount(1)
  await expect(page.locator('.snippets-section .row', { hasText: '{{today}}' })).toHaveCount(0)
})

// Offered from the status bar once the text holds a fill-in (#233).
test('the template tags list what each saves as, once the text holds a fill-in', async ({
  page
}) => {
  const dialog = await newSnippet(page, 'Just a name')
  await expect(dialog.locator('.name-templates')).toHaveCount(0)
  await dialog.locator('.editor').click()
  await page.keyboard.insertText('Ping {{who}}')

  const trigger = dialog.locator('.editor-status .tt-trigger')
  await expect(trigger).toBeVisible()
  await trigger.hover()
  const pop = page.getByRole('dialog', { name: 'Template tags' })
  await expect(pop).toContainText('{{today}}')
  await expect(pop).toContainText('{{week}}')
  await expect(pop).toContainText(today())
  await expect(pop.locator('.tt-row')).toHaveCount(9)
})

// Nine tokens permanently under the field once pushed the body into a scrollbar.
test('the resting document does not scroll its body open', async ({ page }) => {
  await newSnippet(page, 'Standup {{today}}')
  const overflow = await page
    .locator('.snippet-doc:visible')
    .evaluate((doc) => doc.scrollHeight - doc.clientHeight)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('an unknown token is kept, not silently dropped', async ({ page }) => {
  const dialog = await newSnippet(page, 'Build {{version}}')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(
    page.locator('.snippets-section .row', { hasText: 'Build {{version}}' })
  ).toHaveCount(1)
})
