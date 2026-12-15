import { test, expect, openMenu } from './fixtures.mjs'
import { pauseTracing, resumeTracing, settle } from './perfBudget.mjs'

test.beforeEach(async ({ app }) => pauseTracing(app))
test.afterEach(async ({ app }) => resumeTracing(app))

const LARGE = JSON.stringify({
  items: Array.from({ length: 3000 }, (_, id) => ({
    id,
    name: `item-${id}`,
    tags: ['a', 'b', 'c'],
    nested: { x: id, y: [id, id + 1] }
  }))
})

// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env.E2E_PERF, 'timing budgets run in their own serial pass')

test('typing into a large JSON input answers each key promptly', async ({ page }) => {
  test.setTimeout(120_000)
  expect(LARGE.length).toBeGreaterThan(250_000)
  await openMenu(page, 'Tools', 'Format', 'JSON')
  const dialog = page.getByRole('dialog', { name: 'JSON' })
  const input = dialog.getByLabel('JSON', { exact: true })
  await input.fill(LARGE)
  await expect(dialog.locator('.tjs-text')).toContainText('"item-2999"')
  await settle(800)
  await input.click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.evaluate(() => {
    window.keyTimings = []
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'keydown') window.keyTimings.push(entry.duration)
      }
    }).observe({ type: 'event', durationThreshold: 16 })
  })
  await page.keyboard.type('                    ', { delay: 60 })
  await settle(600)
  const timings = await page.evaluate(() => window.keyTimings)

  test.info().annotations.push({ type: 'keydown-ms', description: timings.join(' ') })
  expect(Math.max(0, ...timings)).toBeLessThan(50)
})
