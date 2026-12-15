import { test, expect, newSnippetButton, showPanel, snippetDoc } from './fixtures.mjs'
import {
  DIFF_PAINTED,
  openLargeComparison,
  pauseTracing,
  resumeTracing,
  settle,
  writeLargePair
} from './perfBudget.mjs'

let pair
test.beforeAll(() => {
  pair = writeLargePair()
})
test.afterAll(() => pair.remove())
test.beforeEach(async ({ app }) => pauseTracing(app))
test.afterEach(async ({ app }) => resumeTracing(app))

// From the press on the tab to the frame after the diff is on screen again.
function shownAfterPress(page, selector) {
  return page.evaluate(
    (wanted) =>
      new Promise((resolve) => {
        const isShown = () =>
          [...document.querySelectorAll(wanted)].some((el) => {
            const box = el.getBoundingClientRect()
            return box.width > 0 && box.height > 0
          })
        window.addEventListener(
          'pointerdown',
          (pressed) => {
            const step = () => {
              if (isShown())
                requestAnimationFrame((painted) => resolve(painted - pressed.timeStamp))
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

const diffEditors = (page) => page.locator('.monaco-diff-editor').count()

// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env.E2E_PERF, 'timing budgets run in their own serial pass')

test('coming back to a large comparison from a snippet tab is immediate', async ({ app, page }) => {
  test.setTimeout(120_000)
  await openLargeComparison(app, page, pair)
  await showPanel(page, 'snippets')
  await newSnippetButton(page).click()
  await snippetDoc(page).locator('.editor').click()
  await page.keyboard.type('select 1')
  const tabs = page.locator('.diff-tabs .tab')
  await expect(tabs).toHaveCount(2)
  await settle(500)
  const editors = await diffEditors(page)

  const switches = []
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
    description: switches.map((ms) => ms.toFixed(1)).join(' ')
  })
  expect(Math.max(...switches)).toBeLessThan(100)
  expect(await diffEditors(page)).toBe(editors)
})
