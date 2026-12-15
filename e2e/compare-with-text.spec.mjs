import {
  test,
  expect,
  openSide,
  openSettings,
  saveSettings,
  paneLabel,
  showPanel
} from './fixtures.mjs'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let dir
const file = (name, text) => {
  const path = join(dir, name)
  writeFileSync(path, text)
  return path
}
test.beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'diffbro-compare-text-'))))
test.afterEach(() => rmSync(dir, { recursive: true, force: true }))

const actions = (page) => page.locator('.wait-actions .btn')

// Measured, because a cut label is a rendered property: each label whole, and
// the row inside its pane.
const fitOf = (page) =>
  page.locator('.wait-pane.open').evaluate((pane) => {
    const edge = pane.getBoundingClientRect()
    return [...pane.querySelectorAll('.wait-actions .btn')].map((button) => {
      const label = button.querySelector('span')
      const box = button.getBoundingClientRect()
      return {
        isWhole: label.scrollWidth <= label.clientWidth && button.scrollWidth <= button.clientWidth,
        isInside: box.left >= edge.left && box.right <= edge.right,
        top: Math.round(box.top)
      }
    })
  })

async function toMinimumSize(app, page) {
  const win = await app.browserWindow(page)
  await win.evaluate((w) => {
    const [width, height] = w.getMinimumSize()
    w.setBounds({ width, height })
  })
}

test('the two actions sit side by side, whole, at the default size', async ({ app, page }) => {
  await showPanel(page, 'snippets')
  await openSide(app, page, 'left', file('alpha.txt', 'one\n'))
  await expect(actions(page)).toHaveText(['Choose file', 'Compare with text'])
  const [choose, compare] = await fitOf(page)
  expect([choose.isWhole, choose.isInside, compare.isWhole, compare.isInside]).toEqual([
    true,
    true,
    true,
    true
  ])
  expect(compare.top).toBe(choose.top)
})

test('no label is cut at the minimum window size in the longest locale', async ({ app, page }) => {
  await showPanel(page, 'snippets')
  await openSide(app, page, 'left', file('alpha.txt', 'one\n'))
  await openSettings(page)
  await page.getByRole('combobox', { name: 'Language' }).selectOption('en-XA')
  await saveSettings(page)
  await expect(actions(page).first()).toHaveText(/^\[.*\]$/u)
  await toMinimumSize(app, page)
  await expect
    .poll(async () => (await fitOf(page)).every((fit) => fit.isWhole && fit.isInside))
    .toBe(true)
})

test('Compare with text keeps the loaded side and waits for text on the other', async ({
  app,
  page
}) => {
  await openSide(app, page, 'right', file('beta.txt', 'one\ntwo\n'))
  await page.getByRole('button', { name: 'Compare with text' }).click()

  const columns = page.locator('.paste .pane-col')
  await expect(columns.nth(1).locator('.file-name')).toHaveText('beta.txt')
  const typed = columns.nth(0).locator('textarea')
  await expect(typed).toBeFocused()
  await expect(typed).toHaveValue('')

  await page.keyboard.type('one\nTWO\n')
  await page.locator('.paste .actions .btn-primary').click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()
  await expect(paneLabel(page, 'right')).toHaveText('beta.txt')
})

test('Cancel goes back to the side that was waiting', async ({ app, page }) => {
  await openSide(app, page, 'left', file('alpha.txt', 'one\n'))
  await page.getByRole('button', { name: 'Compare with text' }).click()
  await page.locator('.paste .actions .btn-ghost').click()
  await expect(page.locator('.waiting')).toBeVisible()
  await expect(paneLabel(page, 'left')).toHaveText('alpha.txt')
})
