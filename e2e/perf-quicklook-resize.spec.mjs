import { test, expect, skipUnlessWindowsMayShow } from './fixtures.mjs'

skipUnlessWindowsMayShow('summons Quick Look')
// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env.E2E_PERF, 'timing budgets run in their own serial pass')

// The compact card grows to fit on the first keystroke. Fluent: its height only
// ever moves one way. Crisp: it settles at its final size inside the budget, and
// the window (resized on the native route) is never smaller than the card.
const SETTLE_BUDGET_MS = 250

async function summon(app, page) {
  const [ql] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await ql.waitForLoadState('domcontentloaded')
  await expect(ql.locator('.ql')).toHaveAttribute('data-size', 'bare')
  return ql
}

test('growing the compact card is one-way and settles inside the budget', async ({ app, page }) => {
  const ql = await summon(app, page)
  await ql.evaluate(() => {
    const card = document.querySelector('.ql')
    const samples = []
    const start = performance.now()
    const sample = () => {
      samples.push({
        at: performance.now() - start,
        card: card.getBoundingClientRect().height,
        window: window.innerHeight
      })
      if (performance.now() - start < 600) requestAnimationFrame(sample)
    }
    globalThis.__resize = samples
    requestAnimationFrame(sample)
  })
  await ql.locator('.ql-input').pressSequentially('e')
  await ql.waitForTimeout(700)
  const samples = await ql.evaluate(() => globalThis.__resize)
  const final = samples.at(-1).card
  const heights = samples.map((s) => s.card)
  expect(heights.every((h, i) => i === 0 || h >= heights[i - 1])).toBe(true)
  const settledAt = samples.find((s) => s.card === final).at
  test.info().annotations.push({
    type: 'resize',
    description: `settled at ${Math.round(settledAt)}ms over ${samples.filter((s) => s.at <= settledAt).length} frames, ${heights[0]}→${final}px`
  })
  expect(settledAt).toBeLessThan(SETTLE_BUDGET_MS)
  expect(samples.every((s) => s.window + 1 >= s.card)).toBe(true)
})
