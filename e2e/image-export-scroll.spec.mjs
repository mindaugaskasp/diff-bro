import { test, expect } from './fixtures.mjs'

// Exporting a tall diff walks the view strip by strip. The reader's place in
// the diff is theirs: the walk leaves it where it found it, and scrolling over
// the export dialog moves the dialog, never the diff under it.

const lines = (n, line) => Array.from({ length: n }, (_, i) => line(i)).join('\n')
const LEFT = lines(400, (i) => `${i} INFO request ok`)
const RIGHT = lines(400, (i) => (i % 11 === 0 ? `${i} ERROR upstream 502` : `${i} INFO request ok`))

const editorTop = (page) =>
  page.evaluate(
    () =>
      document.querySelector('.diff-container .monaco-scrollable-element .lines-content')?.style
        .top ?? ''
  )

test('the export leaves the diff where the reader had it, and a wheel over the dialog does not move it', async ({
  page
}) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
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

// The walk scrolls the live diff; a still picture of the view lies over the
// window until the reader's place is back, so nothing is seen to move.
test('a still frame covers the window while a tall export walks the diff, and leaves after', async ({
  app,
  page
}) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(LEFT)
  await page.getByPlaceholder('Paste or type the changed text').fill(RIGHT)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()

  await app.evaluate(({ BrowserWindow }) => {
    const shown = BrowserWindow.getAllWindows()[0]
    const resting = shown.contentView.children.length
    globalThis.__covered = 0
    globalThis.__watch = setInterval(() => {
      const over = shown.contentView.children.length - resting
      globalThis.__covered = Math.max(globalThis.__covered, over)
    }, 5)
  })
  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Export as image' })
  await expect(dialog.locator('.shot img')).toBeVisible()
  const covers = await app.evaluate(({ BrowserWindow }) => {
    clearInterval(globalThis.__watch)
    return {
      during: globalThis.__covered,
      after: BrowserWindow.getAllWindows()[0].contentView.children.length
    }
  })
  expect(covers.during).toBe(1)
  expect(covers.after).toBe(0)
})
