import type { Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'

async function pasteCompare(...[page, left, right]: [Page, string, string]): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

// The deny-all permission handler breaks navigator.clipboard, so the write goes
// through main; reading it back there proves the whole round trip.
test('Copy diff writes a unified patch to the OS clipboard', async ({ app, page }) => {
  await pasteCompare(page, 'alpha\ngamma\n', 'alpha\nBETA\ngamma\n')

  const copy = page.getByRole('button', { name: 'Copy diff' })
  await expect(copy).toBeEnabled()
  await copy.click()
  await expect(page.getByText('Unified diff copied to clipboard.')).toBeVisible()

  await expect.poll(() => clipboardText(app)).toMatch(/^--- /m)
  const clip = await clipboardText(app)
  expect(clip).toMatch(/^\+\+\+ /m)
  expect(clip).toMatch(/^@@ .* @@$/m)
  expect(clip).toContain('+BETA')
  expect(clip).toContain(' alpha')
})

// A bare +0/−0 reads as "did it even run?".
test('identical sides show a No differences state and copy nothing', async ({ page }) => {
  await pasteCompare(page, 'same\nlines\n', 'same\nlines\n')

  await expect(page.locator('.diff-viewer .identical-row')).toContainText('No differences')
  await expect(page.locator('.diff-viewer .status-band')).toBeHidden()

  await page.getByRole('button', { name: 'Copy diff' }).click()
  await expect(page.getByText('The two sides are identical — nothing to copy.')).toBeVisible()
})

// A paste has no extension, so colour depends on content sniffing; plaintext
// collapses to one .mtk class, a grammar yields several.
test('pasted content is syntax-highlighted via content detection', async ({ page }) => {
  await pasteCompare(page, '{"name":"a","count":1}', '{"name":"b","count":2}')

  await expect
    .poll(() =>
      page.evaluate(() => {
        const classes = new Set<string>()
        const tokens = document.querySelectorAll('.diff-container .view-lines span[class*="mtk"]')
        for (const token of tokens) {
          for (const name of token.className.split(/\s+/).filter((part) => part.startsWith('mtk')))
            classes.add(name)
        }
        return classes.size
      })
    )
    .toBeGreaterThanOrEqual(2)
})

// The band rule (docs/standards.md): controls sharing a row are equal-height and
// flex-centred, and the bar never scrolls sideways.
test('the Copy diff button keeps the toolbar band aligned and un-overflowed', async ({ page }) => {
  await pasteCompare(page, 'a\n', 'b\n')

  const toolbar = page.locator('.toolbar')
  const copy = page.getByRole('button', { name: 'Copy diff' })
  const capture = page.getByRole('button', { name: 'Capture', exact: true })
  await expect(copy).toBeVisible()

  const [toolbarBox, copyBox, captureBox] = await Promise.all([
    toolbar.boundingBox(),
    copy.boundingBox(),
    capture.boundingBox()
  ])
  if (!toolbarBox || !copyBox || !captureBox) throw new Error('a toolbar control is off screen')

  expect(copyBox.y).toBeGreaterThanOrEqual(toolbarBox.y - 1)
  expect(copyBox.y + copyBox.height).toBeLessThanOrEqual(toolbarBox.y + toolbarBox.height + 1)

  expect(Math.abs(copyBox.y - captureBox.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(copyBox.height - captureBox.height)).toBeLessThanOrEqual(1)

  const isFitting = await page.evaluate(() => {
    const toolbarElement = document.querySelector('.toolbar')
    if (!toolbarElement) throw new Error('no .toolbar on the page')
    const bar = toolbarElement.getBoundingClientRect()
    const isPageUnscrolled =
      document.documentElement.scrollWidth <= document.documentElement.clientWidth
    return bar.right <= window.innerWidth + 1 && isPageUnscrolled
  })
  expect(isFitting).toBe(true)
})
