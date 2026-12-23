import { test, showPanel } from '../../tests/e2e/Support/fixtures.ts'
import { inStores, seedLibrary } from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync } from 'node:fs'

// The sidebar toggle as built: open, hidden, with a tooltip, and beside a left tab column.
const OUT = 'design/render/out/sidebar-handle/built'
const CORNER = { x: 0, y: 0, width: 640, height: 300 }

test('sidebar toggle, as built', async ({ page }) => {
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await seedLibrary(page)
  await showPanel(page, 'home')
  for (const theme of ['dark', 'light']) {
    await inStores(page, `st('settings').setTheme(a)`, theme)
    await page.waitForTimeout(700)
    await page.mouse.move(900, 600)
    await page.screenshot({ path: `${OUT}/open-${theme}.png`, clip: CORNER })
    await page.locator('.sidebar-toggle').hover()
    await page.locator('.tip-bubble').waitFor()
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${OUT}/open-tip-${theme}.png`, clip: CORNER })
    await page.locator('.sidebar-toggle').click()
    await page.mouse.move(900, 600)
    await page.waitForTimeout(500)
    await page.screenshot({ path: `${OUT}/hidden-${theme}.png`, clip: CORNER })
    await page.locator('.sidebar-toggle').click()
    await page.waitForTimeout(500)
  }
  await inStores(page, `st('settings').setTheme(a)`, 'dark')
  await inStores(page, `st('settings').setTabPlacement(a)`, 'left')
  await page.waitForTimeout(700)
  await page.mouse.move(900, 600)
  await page.screenshot({
    path: `${OUT}/left-column-dark.png`,
    clip: { x: 0, y: 0, width: 900, height: 300 }
  })
})
