import { expect, test } from '../../Support/fixtures.ts'

const numberedLines = (count: number): string =>
  Array.from({ length: count }, (_unused, index) => `line ${String(index)}`).join('\n')

// Monaco adds a diff overview ruler to the modified side only, which made the
// right scrollbar visibly wider than the left.
test('both panes carry the same scrollbar furniture', async ({ page }) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  const many = numberedLines(60)
  await page.getByPlaceholder('Paste or type the original text').fill(many)
  await page
    .getByPlaceholder('Paste or type the changed text')
    .fill(many.replace('line 5', 'LINE 5!'))
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()

  await expect(async () => {
    const chrome = await page.evaluate(() => {
      const [left = 0, modified = 0, diffRuler = 0] = [
        '.editor.original .decorationsOverviewRuler',
        '.editor.modified .decorationsOverviewRuler',
        '.diffOverview, .diffOverviewRuler'
      ].map((selector) => document.querySelector(selector)?.getBoundingClientRect().width ?? 0)
      return { left, right: modified + diffRuler, diffRuler }
    })
    expect(chrome.left).toBeGreaterThan(0)
    expect(chrome.right).toBe(chrome.left)
  }).toPass()
})

// Pinned so a future change to the ruler cannot quietly steal width from one side.
test('the two panes are the same width', async ({ page }) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('one\ntwo')
  await page.getByPlaceholder('Paste or type the changed text').fill('one\nTWO')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()

  await expect(async () => {
    const panes = await page.evaluate(() => {
      const [original, modified] = ['.editor.original', '.editor.modified'].map((selector) => {
        const element = document.querySelector(selector)
        if (!element) throw new Error(`no ${selector} on the page`)
        return Math.round(element.getBoundingClientRect().width)
      })
      return { original, modified }
    })
    expect(panes.original).toBeGreaterThan(0)
    expect(panes.modified).toBe(panes.original)
  }).toPass()
})

// Monaco's 14px default read as a slab down each pane.
test('the pane scrollbars are slim, and the same on both sides', async ({ page }) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  const many = numberedLines(80)
  await page.getByPlaceholder('Paste or type the original text').fill(many)
  await page
    .getByPlaceholder('Paste or type the changed text')
    .fill(many.replace('line 5', 'CHANGED'))
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()

  await expect(async () => {
    const bars = await page.evaluate(() => {
      const [left, right] = [
        '.editor.original .scrollbar.vertical',
        '.editor.modified .scrollbar.vertical'
      ].map((selector) => {
        const element = document.querySelector(selector)
        return element ? Math.round(element.getBoundingClientRect().width) : null
      })
      return { left, right }
    })
    expect(bars.left).toBe(bars.right)
    expect(bars.left).toBeGreaterThan(0)
    expect(bars.left).toBeLessThan(14)
  }).toPass()
})
