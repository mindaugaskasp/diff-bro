import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'

// Search is Monaco's own find widget: per pane, collapsed until asked for, and
// dismissed with Escape (Cmd+F re-focuses the box, as VS Code and browsers do).

async function pasteCompare(...[page, left, right]: [Page, string, string]): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()
}

const pane = (page: Page, side: string): Locator => page.locator(`.editor.${side}`)
const findWidget = (page: Page, side: string): Locator =>
  pane(page, side).locator('.find-widget.visible')

async function openFind(page: Page, side: string): Promise<void> {
  await pane(page, side).locator('.view-line').first().click()
  await page.keyboard.press('ControlOrMeta+f')
}

test('the diff opens with no search on screen', async ({ page }) => {
  await pasteCompare(page, 'apple\napple pie', 'pear')
  await expect(page.locator('.diff-viewer .search')).toHaveCount(0)
  await expect(findWidget(page, 'original')).toHaveCount(0)
  await expect(findWidget(page, 'modified')).toHaveCount(0)
})

test('find opens in the pane you are in, and only that one', async ({ page }) => {
  await pasteCompare(page, 'apple\napple pie\napple sauce', 'pear')

  await openFind(page, 'original')
  await expect(findWidget(page, 'original')).toBeVisible()
  await expect(findWidget(page, 'modified')).toHaveCount(0)
})

test('it counts matches and steps through them', async ({ page }) => {
  await pasteCompare(page, 'apple\napple pie\napple sauce', 'pear')
  await openFind(page, 'original')

  const widget = findWidget(page, 'original')
  await widget.locator('textarea, input').first().fill('apple')
  await expect(widget.locator('.matchesCount')).toContainText('1 of 3')

  await page.keyboard.press('Enter')
  await expect(widget.locator('.matchesCount')).toContainText('2 of 3')
})

test('escape leaves search mode', async ({ page }) => {
  await pasteCompare(page, 'apple\napple pie', 'pear')
  await openFind(page, 'original')
  await expect(findWidget(page, 'original')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(findWidget(page, 'original')).toHaveCount(0)
})

// The widget floats over the diff, so it would otherwise land in an exported picture.
test('the find widget is kept out of an exported image', async ({ page }) => {
  await pasteCompare(page, 'apple\napple pie', 'pear')
  await openFind(page, 'original')
  await expect(findWidget(page, 'original')).toBeVisible()

  const shown = await page.evaluate(() => {
    const content = document.querySelector('.content')
    if (!content) throw new Error('no .content on the page')
    const widgetSelector = '.monaco-editor .find-widget'
    const isSeen = (): boolean | null => {
      const widget = document.querySelector(widgetSelector)
      return widget ? getComputedStyle(widget).display !== 'none' : null
    }
    const isSeenBefore = isSeen()
    content.classList.add('capturing')
    const isSeenDuring = isSeen()
    content.classList.remove('capturing')
    return { before: isSeenBefore, during: isSeenDuring }
  })
  expect(shown.before).toBe(true)
  expect(shown.during).toBe(false)
})
