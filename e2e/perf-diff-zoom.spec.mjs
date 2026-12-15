import { test, expect, clickAppMenuItem } from './fixtures.mjs'
import {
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

const fontPx = (page) =>
  page
    .locator('.monaco-diff-editor .view-lines')
    .first()
    .evaluate((lines) => parseFloat(getComputedStyle(lines).fontSize))

// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env.E2E_PERF, 'timing budgets run in their own serial pass')

test('the first zoom step over a large comparison draws no long frame', async ({ app, page }) => {
  test.setTimeout(120_000)
  await openLargeComparison(app, page, pair)
  await settle(2000)
  await page.evaluate(() => {
    window.longFrames = []
    new PerformanceObserver((list) => {
      for (const frame of list.getEntries()) window.longFrames.push(Math.round(frame.duration))
    }).observe({ type: 'long-animation-frame' })
  })
  const before = await fontPx(page)

  await clickAppMenuItem(app, 'Zoom In')
  await expect.poll(() => fontPx(page)).toBeGreaterThan(before)
  await settle(800)
  const frames = await page.evaluate(() => window.longFrames)

  test.info().annotations.push({ type: 'long-frames-ms', description: frames.join(' ') })
  expect(frames.filter((ms) => ms > 50)).toEqual([])
})
