import type { Locator, Page } from '@playwright/test'
import { expect, showPanel, test } from '../../Support/fixtures.ts'

interface Edges {
  readonly left: number
  readonly right: number
  readonly bottom: number
}

async function openExample(page: Page): Promise<Locator> {
  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
  const doc = page.locator('.snippet-doc:visible')
  await expect(doc).toBeVisible()
  return doc
}

const box = (locator: Locator): Promise<Edges> =>
  locator.evaluate((element) => {
    const { left, right, bottom } = element.getBoundingClientRect()
    return { left, right, bottom }
  })

test('the snippet document ends flush with the window, like every other column', async ({
  page
}) => {
  const doc = await openExample(page)
  const status = await box(doc.locator('.editor-status'))
  const viewport = await page.evaluate(() => window.innerHeight)
  expect(Math.round(status.bottom)).toBe(viewport)

  const main = await box(doc.locator('.doc-main'))
  const editor = await box(doc.locator('.editor-area'))
  expect(Math.round(editor.left)).toBe(Math.round(main.left))
  expect(Math.round(status.right)).toBe(Math.round(main.right))
})

test('with no frame left, the click-to-edit cue is a ring drawn over the code', async ({
  page
}) => {
  const doc = await openExample(page)
  const editor = doc.locator('.editor-area .editor')
  expect(await editor.evaluate((element) => getComputedStyle(element).borderTopWidth)).toBe('0px')
  await doc.locator('.editor-area').hover()
  await expect
    .poll(() => editor.evaluate((element) => getComputedStyle(element).outlineStyle))
    .toBe('solid')
})
