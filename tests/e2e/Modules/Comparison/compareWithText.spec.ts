import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  closeSnippet,
  docActions,
  editInPlace,
  expect,
  openNewSnippet,
  openSettings,
  openSide,
  paneLabel,
  saveSettings,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { focusEditor, typeInEditor } from '../../Support/monaco.ts'

let dir = ''
const file = (name: string, text: string): string => {
  const path = join(dir, name)
  writeFileSync(path, text)
  return path
}
test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'diffbro-compare-text-'))
})
test.afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

const actions = (page: Page): Locator => page.locator('.wait-actions .btn')

interface ActionFit {
  readonly isWhole: boolean
  readonly isInside: boolean
  readonly top: number
}

// Measured, because a cut label is a rendered property.
const fitOf = (page: Page): Promise<ActionFit[]> =>
  page.locator('.wait-pane.open').evaluate((pane) => {
    const edge = pane.getBoundingClientRect()
    return [...pane.querySelectorAll('.wait-actions .btn')].map((button) => {
      const label = button.querySelector('span')
      if (!label) throw new Error('an action button has no label')
      const box = button.getBoundingClientRect()
      return {
        isWhole: label.scrollWidth <= label.clientWidth && button.scrollWidth <= button.clientWidth,
        isInside: box.left >= edge.left && box.right <= edge.right,
        top: Math.round(box.top)
      }
    })
  })

async function toMinimumSize(app: ElectronApplication, page: Page): Promise<void> {
  const mainWindow = await app.browserWindow(page)
  await mainWindow.evaluate((shown: Electron.BrowserWindow) => {
    const [width, height] = shown.getMinimumSize()
    if (width === undefined || height === undefined) throw new Error('no minimum size')
    shown.setBounds({ width, height })
  })
}

test('the two actions sit side by side, whole, at the default size', async ({ app, page }) => {
  await showPanel(page, 'snippets')
  await openSide(app, page, 'left', file('alpha.txt', 'one\n'))
  await expect(actions(page)).toHaveText(['Choose file', 'Paste mode'])
  const [choose, compare] = await fitOf(page)
  if (!choose || !compare) throw new Error('expected two actions')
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

test('Paste mode keeps the loaded side and waits for text on the other', async ({ app, page }) => {
  await openSide(app, page, 'right', file('beta.txt', 'one\ntwo\n'))
  await page.locator('.wait-actions').getByRole('button', { name: 'Paste mode' }).click()

  const columns = page.locator('.paste .pane-col')
  await expect(columns.nth(1).locator('.file-name')).toHaveText('beta.txt')
  const typed = columns.nth(0).locator('textarea')
  await expect(typed).toBeFocused()
  await expect(typed).toHaveValue('')
  const compare = page.locator('.paste .actions .btn-primary')
  await expect(compare).toBeDisabled()

  await page.keyboard.type('one\nTWO\n')
  await expect(compare).toBeEnabled()
  await page.locator('.paste .actions .btn-primary').click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()
  await expect(paneLabel(page, 'right')).toHaveText('beta.txt')
})

async function compareAgainst(page: Page, text: string): Promise<void> {
  await page.locator('.wait-actions').getByRole('button', { name: 'Paste mode' }).click()
  await page.keyboard.type(text)
  await page.locator('.paste .actions .btn-primary').click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible({ timeout: 15000 })
}

// The drag as the browser does it: one DataTransfer shared by dragstart and drop.
async function dropSnippet(page: Page, name: string): Promise<void> {
  await page.locator('.snippets-section .row', { hasText: name }).first().hover()
  await page.evaluate((rowName) => {
    const row = [...document.querySelectorAll('.snippets-section .row')].find((candidate) =>
      candidate.textContent.includes(rowName)
    )
    const drop = document.querySelector('.start-surface')
    if (!row || !drop) throw new Error('no snippet row or start surface to drag between')
    const transfer = new DataTransfer()
    row.dispatchEvent(new DragEvent('dragstart', { dataTransfer: transfer, bubbles: true }))
    drop.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true }))
    drop.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }))
  }, name)
}

// The link is what keeps the pane in step with the library.
test('a snippet compared with text stays linked to the library', async ({ page }) => {
  await openNewSnippet(page)
  const make = page.getByRole('region', { name: 'New snippet' })
  await make.getByPlaceholder('Snippet name…').fill('Live target')
  await typeInEditor(make, 'before-the-edit')
  const save = docActions(page).getByRole('button', { name: 'Save', exact: true })
  await expect(save).toBeEnabled()
  await save.click()
  await closeSnippet(page)

  await dropSnippet(page, 'Live target')
  await expect(paneLabel(page, 'left')).toContainText('Live target', { timeout: 15000 })
  await compareAgainst(page, 'the other side')

  await page.locator('.snippets-section .row', { hasText: 'Live target' }).first().click()
  await editInPlace(page)
  const edit = page.getByRole('region', { name: 'Edit snippet' })
  await focusEditor(edit)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('LIVE-EDIT-MARKER')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await closeSnippet(page)

  await expect(page.locator('.diff-container')).toContainText('LIVE-EDIT-MARKER', {
    timeout: 15000
  })
})

test('a file compared with text is still followed on disk', async ({ app, page }) => {
  const path = file('alpha.txt', 'one\ntwo\n')
  await openSide(app, page, 'left', path)
  await compareAgainst(page, 'one\nTWO\n')

  writeFileSync(path, 'one\nTHREE\n')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.locator('.disk-notice')).toContainText('alpha.txt')
  await expect(page.locator('.diff-container')).toContainText('THREE')
})

test('Cancel goes back to the side that was waiting', async ({ app, page }) => {
  await openSide(app, page, 'left', file('alpha.txt', 'one\n'))
  await page.locator('.wait-actions').getByRole('button', { name: 'Paste mode' }).click()
  await page.locator('.paste .actions .btn-ghost').click()
  await expect(page.locator('.waiting')).toBeVisible()
  await expect(paneLabel(page, 'left')).toHaveText('alpha.txt')
})
