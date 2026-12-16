import type { Locator, Page } from '@playwright/test'
import {
  docActions,
  expect,
  markSecret,
  openNewSnippet,
  paneLabel,
  showPanel,
  test
} from '../../Support/fixtures.ts'

const PROMPT = 'Example — Claude review prompt'
const strip = (page: Page): Locator => page.getByRole('tablist', { name: 'Open comparisons' })
const START = '.start-surface'

// One DataTransfer shared by dragstart and drop, as the browser does it.
// Resolves to whether the drag was allowed to start.
const hasDraggedTabTo = (page: Page, title: string, target: string): Promise<boolean> =>
  page.evaluate(
    ({ title: name, target: selector }) => {
      const tab = [...document.querySelectorAll('.diff-tabs .tab')].find((candidate) =>
        candidate.textContent.includes(name)
      )
      if (tab === undefined) throw new Error(`no tab named ${name}`)
      const transfer = new DataTransfer()
      const hasStarted = tab.dispatchEvent(
        new DragEvent('dragstart', { dataTransfer: transfer, bubbles: true, cancelable: true })
      )
      if (!hasStarted) return false
      const drop = document.querySelector(selector)
      if (drop === null) throw new Error(`nothing to drop on at ${selector}`)
      drop.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true }))
      drop.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }))
      return true
    },
    { title, target }
  )

async function newComparison(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'New comparison' }).click()
  await expect(page.locator(START)).toBeVisible()
}

test('a saved snippet tab dropped on a side loads there, and stays open', async ({ page }) => {
  await showPanel(page, 'snippets')
  await page.locator('.snippets-section .row', { hasText: PROMPT }).first().click()
  await expect(strip(page).getByRole('tab', { name: new RegExp(PROMPT) })).toBeVisible()
  await newComparison(page)

  expect(await hasDraggedTabTo(page, PROMPT, START)).toBe(true)
  await expect(paneLabel(page, 'left')).toContainText(PROMPT, { timeout: 15000 })
  await expect(page.locator('.diff-tabs .tab:has(.kind)', { hasText: PROMPT })).toHaveCount(1)
})

test("an unsaved tab drops the text it shows now, under the tab's name", async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill('Draft notes')
  await doc.locator('.editor').click()
  await page.keyboard.type('typed but not saved')
  await newComparison(page)

  expect(await hasDraggedTabTo(page, 'Draft notes', START)).toBe(true)
  await expect(paneLabel(page, 'left')).toContainText('Draft notes', { timeout: 15000 })
  await expect(page.locator('.wait-pane.loaded .view-lines')).toContainText('typed but not saved')
})

test('a secret snippet tab does not start a drag', async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill('Hidden thing')
  await doc.locator('.editor').click()
  await page.keyboard.type('secret text')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await markSecret(page, 'Hidden thing')
  await newComparison(page)

  expect(await hasDraggedTabTo(page, 'Hidden thing', START)).toBe(false)
})
