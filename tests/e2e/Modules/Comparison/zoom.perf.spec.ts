import type { Page } from '@playwright/test'
import { clickAppMenuItem, expect, test } from '../../Support/fixtures.ts'
import {
  type LargePair,
  largePairOnDisk,
  openLargeComparison,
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

const fontPx = (page: Page): Promise<number> =>
  page
    .locator('.monaco-diff-editor .view-lines')
    .first()
    .evaluate((lines) => Number.parseFloat(getComputedStyle(lines).fontSize))

// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env['E2E_PERF'], 'timing budgets run in their own serial pass')

test('the first zoom step over a large comparison draws no long frame', async ({ app, page }) => {
  test.setTimeout(120_000)
  if (!pair) throw new Error('the large pair was not written')
  await openLargeComparison(app, page, pair)
  await settle(2000)
  await page.evaluate(() => {
    const longFrames: number[] = []
    Reflect.set(window, 'longFrames', longFrames)
    new PerformanceObserver((entries) => {
      for (const frame of entries.getEntries()) longFrames.push(Math.round(frame.duration))
    }).observe({ type: 'long-animation-frame' })
  })
  const before = await fontPx(page)

  await clickAppMenuItem(app, 'Zoom In')
  await expect.poll(() => fontPx(page)).toBeGreaterThan(before)
  await settle(800)
  const frames = await page.evaluate(() => {
    const longFrames: unknown = Reflect.get(window, 'longFrames')
    if (!Array.isArray(longFrames)) throw new Error('the long-frame observer never started')
    return longFrames.filter((duration): duration is number => typeof duration === 'number')
  })

  test.info().annotations.push({ type: 'long-frames-ms', description: frames.join(' ') })
  expect(frames.filter((millis) => millis > 50)).toEqual([])
})
