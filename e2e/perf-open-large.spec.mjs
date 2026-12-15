import { test, expect, clickAppMenuItem, openSide, stubOpenDialog } from './fixtures.mjs'
import { pauseTracing, resumeTracing, settle, writeLargePair } from './perfBudget.mjs'

let pair
test.beforeAll(() => {
  pair = writeLargePair()
})
test.afterAll(() => pair.remove())
test.beforeEach(async ({ app }) => pauseTracing(app))
test.afterEach(async ({ app }) => resumeTracing(app))

const FIRST_TEXT = '.monaco-diff-editor .view-line'

function paintedAfter(page, selector) {
  return page.evaluate(
    (wanted) =>
      new Promise((resolve) => {
        const start = performance.now()
        const step = () => {
          if (document.querySelector(wanted))
            requestAnimationFrame(() => resolve(performance.now() - start))
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
    selector
  )
}

// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env.E2E_PERF, 'timing budgets run in their own serial pass')

test('the second side of a large comparison shows its text promptly', async ({ app, page }) => {
  test.setTimeout(120_000)
  await openSide(app, page, 'left', pair.left)
  await settle(1000)
  await stubOpenDialog(app, pair.right)

  const painted = paintedAfter(page, FIRST_TEXT)
  await clickAppMenuItem(app, 'Open Right')
  const ms = await painted

  test.info().annotations.push({ type: 'first-text-ms', description: ms.toFixed(1) })
  expect(ms).toBeLessThan(300)
})
