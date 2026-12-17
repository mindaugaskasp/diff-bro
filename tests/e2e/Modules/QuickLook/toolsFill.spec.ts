import type { ElectronApplication, Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'
import { FILLING_TOOLS, expectShares, fillFields, measureFill } from '../../Support/toolFill.ts'

// Summons the launcher window, so it runs in Docker, never on a Mac host.
async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql-input')).toBeVisible()
  return launcher
}

async function enterTool(launcher: Page, name: string): Promise<void> {
  await launcher.locator('.ql-input').fill(name)
  await expect(
    launcher.locator('.ql-res:not(.ql-res-create)', { hasText: name }).first()
  ).toBeVisible()
  await launcher.locator('.ql-input').press('ArrowRight')
  await expect(launcher.locator('.qc-name')).toHaveText(name)
}

const IN_LAUNCHER = { bodySelector: '.qc-panel', rootSelector: ':scope > *' }

for (const tool of FILLING_TOOLS) {
  test(`${tool.tile} fills the launcher`, async ({ app, page }) => {
    const launcher = await summon(app, page)
    await enterTool(launcher, tool.tile)
    await fillFields(launcher.locator('.qc-panel'), tool.fields)
    for (const box of tool.boxes) await expect(launcher.locator(box).first()).toBeVisible()
    const fill = await launcher.evaluate(measureFill, { ...IN_LAUNCHER, boxes: tool.boxes })
    test.info().annotations.push({ type: 'fill', description: JSON.stringify(fill) })
    expect(fill.empty, 'free height under the last row').toBeLessThanOrEqual(2)
    expectShares(fill)
    expect(fill.resizable, 'a filling box has no drag handle').toEqual([])
  })
}
