import { test, expect } from './fixtures.mjs'
import { FILLING_TOOLS, fillFields, measureFill, spread } from './toolFill.mjs'

// Summons the launcher window, so it runs in Docker, never on a Mac host.
async function summon(app, page) {
  const [ql] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await ql.waitForLoadState('domcontentloaded')
  await expect(ql.locator('.ql-input')).toBeVisible()
  return ql
}

async function enterTool(ql, alias) {
  await ql.locator('.ql-input').fill(alias)
  await expect(ql.locator('.ql-res:not(.ql-res-create)', { hasText: alias }).first()).toBeVisible()
  await ql.locator('.ql-input').press('ArrowRight')
  await expect(ql.locator('.qc-name')).toHaveText(alias)
}

const IN_LAUNCHER = { bodySelector: '.qc-panel', rootSelector: ':scope > *' }

for (const tool of FILLING_TOOLS) {
  test(`${tool.alias} fills the launcher`, async ({ app, page }) => {
    const ql = await summon(app, page)
    await enterTool(ql, tool.alias)
    await fillFields(ql.locator('.qc-panel'), tool.fields)
    for (const box of tool.boxes) await expect(ql.locator(box).first()).toBeVisible()
    const fill = await ql.evaluate(measureFill, { ...IN_LAUNCHER, boxes: tool.boxes })
    test.info().annotations.push({ type: 'fill', description: JSON.stringify(fill) })
    expect(fill.empty, 'free height under the last row').toBeLessThanOrEqual(2)
    expect(spread(fill.heights), `box heights ${fill.heights.join(', ')}`).toBeLessThanOrEqual(2)
    expect(fill.resizable, 'a filling box has no drag handle').toEqual([])
  })
}
