import type { Locator, Page } from '@playwright/test'
import { expect, openNewSnippet, showPanel, test } from '../../Support/fixtures.ts'

async function openSnippet(page: Page): Promise<Locator> {
  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
  const doc = page.locator('.snippet-doc:visible')
  await expect(doc.locator('.editor')).toBeVisible()
  return doc
}

test('tags sit in a row with no frame, and + Add tag starts editing', async ({ page }) => {
  const doc = await openSnippet(page)
  await expect(doc.locator('.tagfield')).toHaveCount(0)
  await expect(doc.locator('.tag-row .etag')).toHaveText(['example', 'prompt'])

  await doc.getByRole('button', { name: 'Add tag' }).click()
  await expect(page.getByRole('region', { name: 'Edit snippet' })).toBeVisible()
  await expect(doc.getByPlaceholder('add a tag…')).toBeFocused()
})

test('suggestions open over the editor without moving it', async ({ page }) => {
  const doc = await openSnippet(page)
  await doc.getByRole('button', { name: 'Add tag' }).click()
  const editorTop = async (): Promise<number> => {
    const box = await doc.locator('.editor-area').boundingBox()
    if (box === null) throw new Error('the editor area is off screen')
    return box.y
  }
  await doc.getByPlaceholder('add a tag…').blur()
  const before = await editorTop()

  await doc.getByPlaceholder('add a tag…').focus()
  const pop = doc.locator('.tag-pop')
  await expect(pop).toBeVisible()
  await expect(pop).toContainText('2 of 20')
  expect(await editorTop()).toBe(before)
})

// Its own untagged snippet: beside the seeded three, a fourth tag would wait behind +N.
test('Enter adds a chip and × removes it', async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('add a tag…').fill('freshtag')
  await doc.getByPlaceholder('add a tag…').press('Enter')
  await expect(doc.locator('.tag-row .etag', { hasText: 'freshtag' })).toBeVisible()
  await doc.getByRole('button', { name: /Remove tag freshtag/i }).click()
  await expect(doc.locator('.tag-row .etag', { hasText: 'freshtag' })).toHaveCount(0)
})

test('at the tag cap the field keeps focus and says to remove one first', async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  const input = doc.locator('.taginput')
  for (let i = 1; i <= 20; i += 1) {
    await input.fill(`tag-${String(i)}`)
    await input.press('Enter')
  }
  await expect(input).toBeFocused()
  await expect(doc.locator('.tag-pop .cap')).toContainText('remove one to add another')
  await expect(input).not.toBeEditable()
})
