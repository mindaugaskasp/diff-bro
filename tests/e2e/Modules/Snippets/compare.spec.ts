import type { Locator, Page } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  closeComparison,
  closeSnippet,
  docActions,
  editInPlace,
  expect,
  markSecret,
  openNewSnippet,
  openSide,
  paneLabel,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// Dragging is only real in a launched app: the payload rides a DataTransfer the
// browser owns, the drop is a window-level handler, and the content comes back
// through vault:decrypt over IPC. jsdom has none of the three.

const DIAGRAM = 'Example — Mermaid diagram'
// Not its v2, whose name starts the same.
const DIAGRAM_ROW = /Example — Mermaid diagram(?!, v2)/
const PROMPT = 'Example — Claude review prompt'

// Playwright's dragTo does not carry a custom DataTransfer type between two
// elements reliably, so one DataTransfer is shared by dragstart and drop.
async function dragRowTo(...[page, name, targetSelector]: [Page, string, string]): Promise<void> {
  await page.locator('.snippets-section .row', { hasText: name }).first().hover()
  await page.evaluate(
    ({ name: rowName, target }) => {
      const row = [...document.querySelectorAll('.snippets-section .row')].find((candidate) =>
        candidate.textContent.includes(rowName)
      )
      const drop = document.querySelector(target)
      if (!row || !drop) throw new Error(`no row ${rowName} or no drop target ${target}`)
      const transfer = new DataTransfer()
      row.dispatchEvent(new DragEvent('dragstart', { dataTransfer: transfer, bubbles: true }))
      drop.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true }))
      drop.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }))
    },
    { name, target: targetSelector }
  )
}

test('two dropped snippets open as an ordinary comparison', async ({ page }) => {
  await dragRowTo(page, DIAGRAM, '.start-surface')
  await expect(paneLabel(page, 'left')).toContainText(DIAGRAM, { timeout: 15000 })
  // One snippet fills a side and waits, exactly as one file does.
  await expect(page.locator('.monaco-diff-editor')).toHaveCount(0)

  await dragRowTo(page, PROMPT, '.wait-slot.open')
  await expect(paneLabel(page, 'right')).toContainText(PROMPT, { timeout: 15000 })
  await expect(page.locator('.monaco-diff-editor')).toBeVisible({ timeout: 15000 })
})

// A pasted copy would go stale the moment the snippet moved on. Plaintext on
// purpose: a snippet with a preview renders no raw editor to type into.
test('editing a compared snippet updates the diff without a reload', async ({ page }) => {
  await openNewSnippet(page)
  const make = page.getByRole('region', { name: 'New snippet' })
  await make.getByPlaceholder('Snippet name…').fill('Live target')
  // Typed, not pasted: the OS clipboard sometimes did not land under CI's parallel workers.
  await make.locator('.editor').click()
  await page.keyboard.type('before-the-edit')
  const save = docActions(page).getByRole('button', { name: 'Save', exact: true })
  await expect(save).toBeEnabled()
  await save.click()
  await closeSnippet(page)

  await dragRowTo(page, 'Live target', '.start-surface')
  await expect(paneLabel(page, 'left')).toContainText('Live target', {
    timeout: 15000
  })
  await dragRowTo(page, DIAGRAM, '.wait-slot.open')
  await expect(page.locator('.monaco-diff-editor')).toBeVisible({ timeout: 15000 })

  await page.locator('.snippets-section .row', { hasText: 'Live target' }).first().click()
  await editInPlace(page)
  const edit = page.getByRole('region', { name: 'Edit snippet' })
  await edit.locator('.editor').click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('LIVE-EDIT-MARKER')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await closeSnippet(page)

  await expect(page.locator('.diff-container')).toContainText('LIVE-EDIT-MARKER', {
    timeout: 15000
  })
})

// Closing or saving is the diff's business; the library is not touched.
test('closing the comparison leaves both snippets alone', async ({ page }) => {
  const rows = (): Locator => page.locator('.snippets-section .row')
  const before = await rows().count()

  await dragRowTo(page, DIAGRAM, '.start-surface')
  await expect(paneLabel(page, 'left')).toContainText(DIAGRAM, { timeout: 15000 })
  await closeComparison(page)

  await expect(rows()).toHaveCount(before)
  await expect(rows().filter({ hasText: DIAGRAM_ROW })).toHaveCount(1)
})

test('a secret snippet is not draggable', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Prod API key')
  await editor.locator('.editor').click()
  await page.keyboard.type('sk-live-DEADBEEF')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await markSecret(page, 'Prod API key')
  await closeSnippet(page)

  const secret = page.locator('.snippets-section .row', { hasText: 'Prod API key' }).first()
  await expect(secret).toHaveAttribute('draggable', 'false')
  const ordinary = page.locator('.snippets-section .row', { hasText: DIAGRAM_ROW }).first()
  await expect(ordinary).toHaveAttribute('draggable', 'true')
})

const paneOrder = (waiting: Locator): Promise<string[]> =>
  waiting.evaluate((shown) =>
    [...shown.querySelectorAll(':scope > .wait-pane')].map((pane) =>
      pane.classList.contains('loaded') ? 'loaded' : 'open'
    )
  )

test('one side loaded shows its contents and an empty pane, in pane order', async ({ page }) => {
  const row = page.locator('.row', { hasText: DIAGRAM_ROW }).first()
  const rowBox = await boxOf(row)
  const paneBox = await boxOf(page.locator('.pane'))
  await page.mouse.move(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(paneBox.x + paneBox.width / 2, paneBox.y + paneBox.height / 2, {
    steps: 10
  })
  await page.mouse.up()

  const waiting = page.locator('.waiting')
  await expect(waiting).toBeVisible()
  expect(await paneOrder(waiting)).toEqual(['loaded', 'open'])
  await expect(waiting.locator('.wait-pane.loaded .monaco-editor')).toBeVisible()
  // Accent on the rim, never the label: as ink it fails contrast on solar, meridian, sepia.
  const open = waiting.locator('.wait-slot.open')
  expect(await open.evaluate((slot) => getComputedStyle(slot).borderStyle)).toBe('dashed')
  await expect(open.locator('.wait-label')).toContainText('Right')

  expect(await open.evaluate((slot) => slot.tagName)).toBe('BUTTON')
  expect(await open.evaluate((slot) => getComputedStyle(slot).cursor)).toBe('pointer')
  await expect(open).toHaveAttribute('aria-label', /Choose the Right file/)
})

test('the empty pane sits on the left when the LEFT side is missing', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-right-only-'))
  try {
    const right = join(dir, 'right.txt')
    writeFileSync(right, 'only the right\n')
    await openSide(app, page, 'right', right)

    const waiting = page.locator('.waiting')
    await expect(waiting).toBeVisible()
    await expect(waiting.locator('.wait-label')).toContainText('Left')
    expect(await paneOrder(waiting)).toEqual(['open', 'loaded'])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// "Is the drop zone visible" is a rendered property, not a state flag, so it is measured.
test('the pane marks the area a dragged snippet would land in', async ({ page }) => {
  const row = page.locator('.snippets-section .row[draggable="true"]').first()
  await row.waitFor()
  await expect(page.locator('.drop-overlay.in-pane')).toHaveCount(0)

  await page.evaluate(() => {
    const source = document.querySelector('.snippets-section .row[draggable="true"]')
    const pane = document.querySelector('.pane')
    if (!source || !pane) throw new Error('no draggable row or no pane')
    const transfer = new DataTransfer()
    source.dispatchEvent(new DragEvent('dragstart', { dataTransfer: transfer, bubbles: true }))
    pane.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true }))
    pane.dispatchEvent(new DragEvent('dragover', { dataTransfer: transfer, bubbles: true }))
  })

  const overlay = page.locator('.drop-overlay.in-pane')
  await expect(overlay).toBeVisible()
  const rim = await overlay.evaluate((shown) => {
    const style = getComputedStyle(shown, '::before')
    return { style: style.borderStyle, width: style.borderTopWidth }
  })
  expect(rim.style).toBe('dashed')
  expect(Number.parseFloat(rim.width)).toBeGreaterThanOrEqual(2)
})
