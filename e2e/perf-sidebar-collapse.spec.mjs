import { test, expect } from './fixtures.mjs'
import {
  openLargeComparison,
  pauseTracing,
  rendererMetrics,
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

const asideWidth = (page) =>
  page.locator('aside.saved').evaluate((el) => el.getBoundingClientRect().width)

// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env.E2E_PERF, 'timing budgets run in their own serial pass')

test('collapsing the sidebar over a large comparison restyles only what moves', async ({
  app,
  page
}) => {
  test.setTimeout(120_000)
  await openLargeComparison(app, page, pair)
  await settle(1000)
  const metrics = await rendererMetrics(app, page)

  await page.locator('.usb-grip').hover()
  const before = await metrics()
  await page.getByRole('button', { name: 'Hide the sidebar' }).click()
  await expect.poll(() => asideWidth(page)).toBeLessThan(2)
  await settle(300)
  const after = await metrics()

  const recalcMs = (after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000
  test.info().annotations.push({ type: 'recalc-ms', description: recalcMs.toFixed(1) })
  expect(recalcMs).toBeLessThan(30)
})
