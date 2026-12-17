import type { Locator, Page } from '@playwright/test'
import { expect, openNewSnippet, showPanel, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'
import { typeInEditor } from '../../Support/monaco.ts'

const bottomOf = async (locator: Locator): Promise<number> => {
  const box = await boxOf(locator)
  return Math.round(box.y + box.height)
}
const topBand = (page: Page): Locator => page.locator('.usb-controls:visible')

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 860 })
})

test('the snippet head is taller than the sidebar search band, by two fifths', async ({ page }) => {
  await showPanel(page, 'snippets')
  await page.locator('.snippets-section .row').first().click()
  const doc = page.getByRole('region', { name: 'Snippet', exact: true })
  const head = await boxOf(doc.locator('.doc-head'))
  expect(head.height).toBe(69)
  await showPanel(page, 'home')
  expect(Math.round(head.y + head.height)).toBe((await bottomOf(topBand(page))) + 20)
})

const addTags = async (doc: Locator, tags: readonly string[]): Promise<void> => {
  const input = doc.getByRole('textbox', { name: 'Add tag' })
  for (const tag of tags) {
    await input.fill(tag)
    await input.press('Enter')
  }
}

test('three tags show, and the rest wait behind a +N that lists them all', async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  const head = doc.locator('.doc-head')
  const more = head.getByRole('button', { name: /more tags/ })

  await addTags(doc, ['alpha', 'bravo', 'charlie'])
  await expect(head.locator('.etag:visible')).toHaveCount(3)
  await expect(more).toHaveCount(0)

  await addTags(doc, ['delta', 'echo', 'foxtrot', 'golf', 'hotel-long-tag-name'])
  expect((await boxOf(head)).height).toBe(69)
  await expect(head.locator('.tag-row > .etag:visible')).toHaveCount(3)
  await expect(more).toHaveText('+5')
  await more.click()
  const all = page.getByRole('group', { name: 'All tags' })
  await expect(all.locator('.etag')).toHaveCount(8)
  await expect(all).toContainText('hotel-long-tag-name')
})

test('the bar is a quiet title over its tags, part of the document', async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill('Release checklist')
  await addTags(doc, ['alpha'])
  const shape = await doc.locator('.doc-head').evaluate((head) => {
    const input = head.querySelector('.doc-name input')
    const dotElement = head.querySelector('.tw-dot')
    const field = head.querySelector('.ghost-field')
    const editor = head.parentElement?.querySelector('.editor .monaco-editor')
    if (!input || !dotElement || !field || !editor) throw new Error('the head is incomplete')
    const css = getComputedStyle(input)
    const dot = dotElement.getBoundingClientRect()
    const name = input.getBoundingClientRect()
    return {
      size: css.fontSize,
      weight: css.fontWeight,
      isTagsBelow: dot.top >= name.bottom - 1,
      dotOffset: Math.abs(dot.left - (name.left + Number.parseFloat(css.paddingLeft))),
      rule: getComputedStyle(head).borderBottomWidth,
      isSameGround:
        getComputedStyle(head).backgroundColor === getComputedStyle(editor).backgroundColor,
      fieldEdge: getComputedStyle(field).borderTopColor
    }
  })
  expect(shape).toMatchObject({
    size: '16px',
    weight: '600',
    isTagsBelow: true,
    rule: '0px',
    isSameGround: true
  })
  expect(shape.dotOffset).toBeLessThanOrEqual(1)
})

test('a tag is a dot and a word, not a filled pill', async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await addTags(doc, ['alpha'])
  const tag = doc.locator('.tag-row > .etag')
  await expect(tag).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(tag).toHaveCSS('font-weight', '400')
  await expect(tag.locator('.tw-dot')).toBeVisible()
})

for (const width of [1280, 900]) {
  test(`the add-tag popup stays in a ${String(width)}px window`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await openNewSnippet(page)
    const doc = page.getByRole('region', { name: 'New snippet' })
    await addTags(doc, ['release', 'infra-prod', 'claude', 'example', 'security', 'docs'])
    await doc.getByRole('textbox', { name: 'Add tag' }).focus()
    const pop = doc.locator('.tag-pop')
    await expect(pop).toBeVisible()
    const box = await boxOf(pop)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    const overflow = await page.evaluate(() => {
      const root = document.scrollingElement
      if (!root) throw new Error('no scrolling element')
      return root.scrollWidth - root.clientWidth
    })
    expect(overflow).toBe(0)
  })
}

test('"Saves as" sits inside the name field, and an empty name says it needs one', async ({
  page
}) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  const name = doc.getByPlaceholder('Snippet name…')
  await name.fill('Standup {{today}}')

  const hint = doc.locator('.name-templates')
  await expect(hint).toBeVisible()
  const field = await boxOf(doc.locator('.doc-name .ghost-field'))
  const box = await boxOf(hint)
  expect(box.y).toBeGreaterThanOrEqual(field.y)
  expect(box.y + box.height).toBeLessThanOrEqual(field.y + field.height)
  expect(box.x + box.width).toBeLessThanOrEqual(field.x + field.width)

  await name.fill(`${'A very long standup title that fills the whole field '.repeat(3)}{{today}}`)
  await expect(hint).toBeHidden()

  await typeInEditor(doc, 'some content')
  await name.fill('')
  await expect(doc.getByPlaceholder('A snippet needs a name to save.')).toBeVisible()
  await expect(doc.locator('.doc-name .ghost-field')).toHaveClass(/invalid/)
})
