import { test, showPanel } from '../../tests/e2e/Support/fixtures.ts'
import { inStores, seedLibrary } from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync } from 'node:fs'

// The vertical tab column as built: both sides, resized, and beside the narrowest sidebar.
const OUT = 'design/render/out/vertical-tabs/built'

test('vertical tabs, as built', async ({ page }) => {
  test.setTimeout(300_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await seedLibrary(page)
  await showPanel(page, 'snippets')
  for (const name of ['Backfill script', 'Feature flags', 'Service architecture']) {
    await page.locator('.snippets-section .row', { hasText: name }).first().click()
    await page.waitForTimeout(300)
  }
  await page.locator('[data-tour="snippet-new"]').click()
  await page.locator('[data-tour="snippet-new"]').click()
  await page.mouse.move(700, 500)
  for (const side of ['right', 'left']) {
    await inStores(page, `st('settings').setTabPlacement(a)`, side)
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${OUT}/${side}-dark.png` })
  }
  await inStores(page, `st('settings').setTheme(a)`, 'light')
  await inStores(page, `st('settings').setTabPlacement(a)`, 'right')
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/right-light.png` })
  await inStores(page, `st('settings').setTheme(a)`, 'dark')
  await page.waitForTimeout(600)
  const grip = await page.locator('.tab-grip').boundingBox()
  await page.mouse.move(grip.x + 4, 400)
  await page.mouse.down()
  await page.mouse.move(grip.x - 120, 400, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${OUT}/right-wide-dark.png` })
  await page.locator('.tab', { hasText: 'Feature flags' }).click({ button: 'right' })
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${OUT}/right-menu-dark.png` })
  await page.keyboard.press('Escape')
  const edge = await page.locator('.saved').boundingBox()
  await page.mouse.move(edge.x + edge.width - 3, 500)
  await page.mouse.down()
  await page.mouse.move(120, 500, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  await showPanel(page, 'home')
  await page.mouse.move(700, 500)
  await page.screenshot({ path: `${OUT}/sidebar-narrow-dark.png` })
})
