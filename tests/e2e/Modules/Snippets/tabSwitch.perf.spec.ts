import type { Page } from '@playwright/test'
import { expect, newSnippetButton, showPanel, snippetDoc, test } from '../../Support/fixtures.ts'
import {
  DIFF_PAINTED,
  type LargePair,
  largePairOnDisk,
  openLargeComparison,
  pauseTracing,
  resumeTracing,
  settle
} from '../../Support/perfBudget.ts'
import { typeInEditor } from '../../Support/monaco.ts'

let pair: LargePair | undefined
test.beforeAll(() => {
  pair = largePairOnDisk()
})
test.afterAll(() => pair?.remove())
test.beforeEach(async ({ app }) => pauseTracing(app))
test.afterEach(async ({ app }) => resumeTracing(app))

// From the press on the tab to the frame after the diff is on screen again.
function shownAfterPress(page: Page, selector: string): Promise<number> {
  return page.evaluate(
    (wanted) =>
      new Promise<number>((resolve) => {
        window.addEventListener(
          'pointerdown',
          (pressed) => {
            const step = (): void => {
              const isShown = [...document.querySelectorAll(wanted)].some((shown) => {
                const box = shown.getBoundingClientRect()
                return box.width > 0 && box.height > 0
              })
              if (isShown)
                requestAnimationFrame((painted) => {
                  resolve(painted - pressed.timeStamp)
                })
              else requestAnimationFrame(step)
            }
            requestAnimationFrame(step)
          },
          { capture: true, once: true }
        )
      }),
    selector
  )
}

const diffEditors = (page: Page): Promise<number> => page.locator('.monaco-diff-editor').count()

// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env['E2E_PERF'], 'timing budgets run in their own serial pass')

test('coming back to a large comparison from a snippet tab is immediate', async ({ app, page }) => {
  test.setTimeout(120_000)
  if (!pair) throw new Error('the large pair was not written')
  await openLargeComparison(app, page, pair)
  await showPanel(page, 'snippets')
  await newSnippetButton(page).click()
  await typeInEditor(snippetDoc(page), 'select 1')
  const tabs = page.locator('.diff-tabs .tab')
  await expect(tabs).toHaveCount(2)
  await settle(500)
  const editors = await diffEditors(page)

  const switches: number[] = []
  for (let round = 0; round < 3; round++) {
    await tabs.nth(1).click()
    await expect(snippetDoc(page).locator('.view-lines')).toBeVisible()
    await settle(300)
    const shown = shownAfterPress(page, DIFF_PAINTED)
    await tabs.nth(0).click()
    switches.push(await shown)
    await settle(300)
  }

  test.info().annotations.push({
    type: 'switch-ms',
    description: switches.map((millis) => millis.toFixed(1)).join(' ')
  })
  expect(Math.max(...switches)).toBeLessThan(100)
  expect(await diffEditors(page)).toBe(editors)
})
