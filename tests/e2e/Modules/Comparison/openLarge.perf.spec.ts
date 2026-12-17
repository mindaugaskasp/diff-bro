import type { Page } from '@playwright/test'
import { clickAppMenuItem, expect, openSide, stubOpenDialog, test } from '../../Support/fixtures.ts'
import {
  type LargePair,
  largePairOnDisk,
  pauseTracing,
  resumeTracing,
  settle
} from '../../Support/perfBudget.ts'

let pair: LargePair | undefined
test.beforeAll(() => {
  pair = largePairOnDisk()
})
test.afterAll(() => pair?.remove())
test.beforeEach(async ({ app }) => pauseTracing(app))
test.afterEach(async ({ app }) => resumeTracing(app))

const FIRST_TEXT = '.monaco-diff-editor .view-line'

function paintedAfter(page: Page, selector: string): Promise<number> {
  return page.evaluate(
    (wanted) =>
      new Promise<number>((resolve) => {
        const start = performance.now()
        const step = (): void => {
          if (document.querySelector(wanted))
            requestAnimationFrame(() => {
              resolve(performance.now() - start)
            })
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
    selector
  )
}

// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env['E2E_PERF'], 'timing budgets run in their own serial pass')

test('the second side of a large comparison shows its text promptly', async ({ app, page }) => {
  test.setTimeout(120_000)
  if (!pair) throw new Error('the large pair was not written')
  await openSide(app, page, 'left', pair.left)
  await settle(1000)
  await stubOpenDialog(app, pair.right)

  const painted = paintedAfter(page, FIRST_TEXT)
  await clickAppMenuItem(app, 'Open Right…')
  const millis = await painted

  test.info().annotations.push({ type: 'first-text-ms', description: millis.toFixed(1) })
  expect(millis).toBeLessThan(300)
})
