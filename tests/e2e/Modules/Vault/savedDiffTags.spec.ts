import type { Locator, Page } from '@playwright/test'
import { enterPasteMode, expect, test } from '../../Support/fixtures.ts'

// The row no longer says Untagged (#276): its section header does.
const untaggedSection = (page: Page): Locator =>
  page.locator('.ts-head[data-path="∅"] + .ts-rows > li.diff')

// The tag lands in the plaintext metadata beside the ciphertext and the row renders from it;
// the reported bug was a JSON diff showing "Untagged" with a tag applied.

// Two .json sides, so the diff's format is json: the tag that used to be swallowed.
async function saveJsonDiff(...[page, name, tag]: [Page, string, string | null]): Promise<Locator> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('{\n  "a": 1\n}')
  await page.getByPlaceholder('Paste or type the changed text').fill('{\n  "a": 2\n}')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  if (tag !== null) {
    await dialog.getByPlaceholder('Add a tag…').fill(tag)
    await dialog.getByPlaceholder('Add a tag…').press('Enter')
  }
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
  return page.locator('li.diff', { hasText: name })
}

// Under its tag's own header a row leaves the tag out (design review, finding 11).
const underTag = (page: Page, tag: string): Locator =>
  page.locator(`.ts-head[data-path="${tag}"] + .ts-rows > li.diff`)

test('a diff saved with a tag lists under that tag, not "Untagged"', async ({ page }) => {
  await saveJsonDiff(page, 'E2E tagged diff', 'release')
  await expect(underTag(page, 'release').filter({ hasText: 'E2E tagged diff' })).toBeVisible()
  await expect(untaggedSection(page).filter({ hasText: 'E2E tagged diff' })).toHaveCount(0)
})

test('a diff saved without a tag carries no tag word and lists under Untagged', async ({
  page
}) => {
  const row = await saveJsonDiff(page, 'E2E bare diff', null)
  await expect(row.locator('.tag-word')).toHaveCount(0)
  await expect(untaggedSection(page).filter({ hasText: 'E2E bare diff' })).toBeVisible()
})

test('a saved diff can be retagged after the fact', async ({ page }) => {
  const row = await saveJsonDiff(page, 'E2E retag me', null)
  await expect(row.locator('.tag-word')).toHaveCount(0)

  await row.hover()
  await row.getByRole('button', { name: 'Edit tags' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit tags' })
  await dialog.getByPlaceholder('Add a tag…').fill('reviewed')
  await dialog.getByPlaceholder('Add a tag…').press('Enter')
  await dialog.getByRole('button', { name: 'Save tags' }).click()

  await expect(dialog).toHaveCount(0)
  await expect(underTag(page, 'reviewed').filter({ hasText: 'E2E retag me' })).toBeVisible()
  await expect(untaggedSection(page).filter({ hasText: 'E2E retag me' })).toHaveCount(0)
})
