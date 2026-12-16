import type { Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'
import {
  type LargePair,
  largePairOnDisk,
  openLargeComparison,
  pauseTracing,
  rendererMetrics,
  resumeTracing,
  settle
} from '../../Support/perfBudget.ts'

let pair: LargePair | undefined
test.beforeAll(() => {
  pair = largePairOnDisk()
})
test.afterAll(() => {
  pair?.remove()
})
test.beforeEach(async ({ app }) => pauseTracing(app))
test.afterEach(async ({ app }) => resumeTracing(app))

const asideWidth = (page: Page): Promise<number> =>
  page.locator('aside.saved').evaluate((element) => element.getBoundingClientRect().width)

// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env['E2E_PERF'], 'timing budgets run in their own serial pass')

test('collapsing the sidebar over a large comparison restyles only what moves', async ({
  app,
  page
}) => {
  test.setTimeout(120_000)
  if (pair === undefined) throw new Error('the large pair was not written')
  await openLargeComparison(app, page, pair)
  await settle(1000)
  const metrics = await rendererMetrics(app, page)

  await page.locator('.usb-grip').hover()
  const before = await metrics()
  await page.getByRole('button', { name: 'Hide the sidebar' }).click()
  await expect.poll(() => asideWidth(page)).toBeLessThan(2)
  await settle(300)
  const after = await metrics()

  const recalcMs =
    ((after['RecalcStyleDuration'] ?? 0) - (before['RecalcStyleDuration'] ?? 0)) * 1000
  test.info().annotations.push({ type: 'recalc-ms', description: recalcMs.toFixed(1) })
  expect(recalcMs).toBeLessThan(30)
})
