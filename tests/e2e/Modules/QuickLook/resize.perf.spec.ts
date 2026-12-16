import type { ElectronApplication, Page } from '@playwright/test'
import { expect, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

skipUnlessWindowsMayShow('summons Quick Look')
// Timing budgets: measured alone, never beside other tests. `make e2e-perf`.
test.skip(!process.env['E2E_PERF'], 'timing budgets run in their own serial pass')

// Fluent: the card's height only moves one way. Crisp: it settles inside the
// budget, and the natively resized window is never smaller than the card.
const SETTLE_BUDGET_MS = 250

interface ResizeSample {
  readonly at: number
  readonly card: number
  readonly window: number
}

async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql')).toHaveAttribute('data-size', 'bare')
  return launcher
}

function startSampling(): void {
  const card = document.querySelector('.ql')
  if (!card) throw new Error('no Quick Look card')
  const samples: ResizeSample[] = []
  const start = performance.now()
  const sample = (): void => {
    samples.push({
      at: performance.now() - start,
      card: card.getBoundingClientRect().height,
      window: window.innerHeight
    })
    if (performance.now() - start < 600) requestAnimationFrame(sample)
  }
  Reflect.set(globalThis, '__resize', samples)
  requestAnimationFrame(sample)
}

const isNumberAt = (sample: unknown, key: string): boolean =>
  typeof sample === 'object' && sample !== null && typeof Reflect.get(sample, key) === 'number'

const isResizeSample = (sample: unknown): sample is ResizeSample =>
  ['at', 'card', 'window'].every((key) => isNumberAt(sample, key))

async function samplesIn(launcher: Page): Promise<ResizeSample[]> {
  const stashed: unknown = await launcher.evaluate((): unknown =>
    Reflect.get(globalThis, '__resize')
  )
  if (!Array.isArray(stashed) || !stashed.every(isResizeSample)) {
    throw new Error('no resize samples were taken')
  }
  return stashed
}

test('growing the compact card is one-way and settles inside the budget', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await launcher.evaluate(startSampling)
  await launcher.locator('.ql-input').pressSequentially('e')
  await launcher.waitForTimeout(700)
  const samples = await samplesIn(launcher)
  const last = samples.at(-1)
  if (!last) throw new Error('no resize samples were taken')
  const final = last.card
  const heights = samples.map((sample) => sample.card)
  expect(heights.every((height, index) => index === 0 || height >= (heights[index - 1] ?? 0))).toBe(
    true
  )
  const settled = samples.find((sample) => sample.card === final)
  if (!settled) throw new Error('the card never reached its final height')
  const settledAt = settled.at
  test.info().annotations.push({
    type: 'resize',
    description: `settled at ${String(Math.round(settledAt))}ms over ${String(samples.filter((sample) => sample.at <= settledAt).length)} frames, ${String(heights[0])}→${String(final)}px`
  })
  expect(settledAt).toBeLessThan(SETTLE_BUDGET_MS)
  expect(samples.every((sample) => sample.window + 1 >= sample.card)).toBe(true)
})
