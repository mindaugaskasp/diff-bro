import type { Page } from '@playwright/test'
import { enterPasteMode, expect, test } from '../../Support/fixtures.ts'

// A tall export walks the view strip by strip; the reader's place in the diff is
// theirs, and a wheel over the dialog moves the dialog, never the diff under it.

const lines = (count: number, line: (index: number) => string): string =>
  Array.from({ length: count }, (_unused, index) => line(index)).join('\n')
const LEFT = lines(400, (index) => `${String(index)} INFO request ok`)
const RIGHT = lines(400, (index) =>
  index % 11 === 0 ? `${String(index)} ERROR upstream 502` : `${String(index)} INFO request ok`
)

const editorTop = (page: Page): Promise<string> =>
  page.evaluate(
    () =>
      document.querySelector<HTMLElement>(
        '.diff-container .monaco-scrollable-element .lines-content'
      )?.style.top ?? ''
  )

test('the export leaves the diff where the reader had it, and a wheel over the dialog does not move it', async ({
  page
}) => {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(LEFT)
  await page.getByPlaceholder('Paste or type the changed text').fill(RIGHT)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()

  const editor = page.locator('.diff-container .editor.modified')
  await editor.hover()
  await page.mouse.wheel(0, 2400)
  await expect.poll(() => editorTop(page)).not.toBe('0px')
  const before = await editorTop(page)

  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Export as image' })
  await expect(dialog.locator('.shot img')).toBeVisible()
  expect(await editorTop(page)).toBe(before)

  await dialog.locator('.shot').hover()
  await page.mouse.wheel(0, 1200)
  await page.waitForTimeout(300)
  expect(await editorTop(page)).toBe(before)
})

// A still picture of the view lies over the window while the walk scrolls the live diff.
test('a still frame covers the window while a tall export walks the diff, and leaves after', async ({
  app,
  page
}) => {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(LEFT)
  await page.getByPlaceholder('Paste or type the changed text').fill(RIGHT)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()

  await app.evaluate(({ BrowserWindow }) => {
    const [shown] = BrowserWindow.getAllWindows()
    if (!shown) throw new Error('no window is open')
    const resting = shown.contentView.children.length
    Reflect.set(globalThis, '__covered', 0)
    const watch = setInterval(() => {
      const over = shown.contentView.children.length - resting
      const covered: unknown = Reflect.get(globalThis, '__covered')
      Reflect.set(globalThis, '__covered', Math.max(Number(covered), over))
    }, 5)
    Reflect.set(globalThis, '__stopWatch', () => {
      clearInterval(watch)
    })
  })
  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Export as image' })
  await expect(dialog.locator('.shot img')).toBeVisible()
  // The frame lifts a few frames after the picture shows, never before it.
  await expect
    .poll(() =>
      app.evaluate(
        ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.contentView.children.length
      )
    )
    .toBe(0)
  const during = await app.evaluate(() => {
    const stopWatch: unknown = Reflect.get(globalThis, '__stopWatch')
    if (typeof stopWatch === 'function') Reflect.apply(stopWatch, undefined, [])
    const covered: unknown = Reflect.get(globalThis, '__covered')
    return typeof covered === 'number' ? covered : null
  })
  expect(during).toBe(1)
})
