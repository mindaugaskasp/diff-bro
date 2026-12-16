import type { ElectronApplication, Page } from '@playwright/test'
import { clickAppMenuItem, expect, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

// At the window's own minimum nothing may push the document wider than the
// viewport. Read off getMinimumSize(), so moving the minimum re-aims the test.

interface Size {
  readonly width: number
  readonly height: number
}

const minimumSize = async (app: ElectronApplication, page: Page): Promise<Size> => {
  const win = await app.browserWindow(page)
  return win.evaluate((shown: Electron.BrowserWindow) => {
    const [width = 0, height = 0] = shown.getMinimumSize()
    shown.setBounds({ width, height })
    return { width, height }
  })
}

const sidewaysOverflow = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const doc = document.documentElement
    return doc.scrollWidth - doc.clientWidth
  })

test('the app does not scroll sideways at its minimum window size', async ({ app, page }) => {
  const { width } = await minimumSize(app, page)
  expect(width).toBeGreaterThan(0)

  await expect.poll(() => sidewaysOverflow(page)).toBe(0)
})

// The bar must fit, not merely be contained, or its last action is clipped behind a scroll.
test('the toolbar is not clipped at the minimum window size', async ({ app, page }) => {
  await minimumSize(app, page)

  await expect
    .poll(() =>
      page
        .locator('.toolbar .options')
        .evaluate((element) => element.scrollWidth - element.clientWidth)
    )
    .toBe(0)
})

// Measured as overflow, not a gutter: macOS overlay scrollbars take no layout width.
test('the toolbar has nothing to scroll at the minimum size', async ({ app, page }) => {
  await minimumSize(app, page)

  const options = page.locator('.toolbar .options')
  await expect
    .poll(() => options.evaluate((element) => element.scrollHeight - element.clientHeight))
    .toBe(0)

  // Neither axis may scroll, and both stay visible so a popover hangs below the bar.
  const { overflowX, overflowY } = await options.evaluate((element) => {
    const computed = getComputedStyle(element)
    return { overflowX: computed.overflowX, overflowY: computed.overflowY }
  })
  expect(overflowX).toBe('visible')
  expect(overflowY).toBe('visible')
})

const hiddenInBar = (page: Page): Promise<number> =>
  page.locator('.toolbar .options').evaluate((element) => element.scrollWidth - element.clientWidth)

async function widenSidebarToCap(page: Page): Promise<void> {
  const box = await boxOf(page.locator('.usb-grip'))
  await page.mouse.move(box.x + box.width / 2, box.y + 200)
  await page.mouse.down()
  // Past SIDEBAR_MAX on purpose; clampSidebarWidth pins the sidebar to 468.
  await page.mouse.move(box.x + 400, box.y + 200, { steps: 8 })
  await page.mouse.up()
  await expect
    .poll(() =>
      page
        .locator('.saved')
        .evaluate((element) => Math.round(element.getBoundingClientRect().width))
    )
    .toBe(468)
}

const setZoom = async (app: ElectronApplication, page: Page, level: number): Promise<void> => {
  const win = await app.browserWindow(page)
  await win.evaluate((shown: Electron.BrowserWindow, zoom: number) => {
    shown.webContents.setZoomLevel(zoom)
  }, level)
}

// The application menu, not the in-app bar, which exists only on Windows and Linux.
async function switchToPseudolocale(app: ElectronApplication, page: Page): Promise<void> {
  await clickAppMenuItem(app, 'Settings…')
  await page.getByRole('combobox', { name: /Language|Łàńğūàğé/u }).selectOption('en-XA')
  await page.keyboard.press('Escape')
}

// en-XA pads every message by ~40%; a minimum tuned to English reintroduces the scroll.
test('a longer locale fits the toolbar as well as the application', async ({ app, page }) => {
  await minimumSize(app, page)
  await switchToPseudolocale(app, page)

  await expect.poll(() => sidewaysOverflow(page)).toBe(0)
  await expect.poll(() => hiddenInBar(page)).toBe(0)
})

test('the toolbar fits with the sidebar dragged to its cap', async ({ app, page }) => {
  await minimumSize(app, page)
  await widenSidebarToCap(page)

  await expect.poll(() => hiddenInBar(page)).toBe(0)
})

// A language switch changes what controls measure without resizing their row, so no ResizeObserver fires.
test('a longer locale re-measures the bar even at an unchanged window size', async ({
  app,
  page
}) => {
  await minimumSize(app, page)
  await widenSidebarToCap(page)
  await switchToPseudolocale(app, page)

  await expect.poll(() => sidewaysOverflow(page)).toBe(0)
  await expect.poll(() => hiddenInBar(page)).toBe(0)
})

// The window pins its zoom factor at 1, so the level is set directly; 1.2^2.5 leaves ~710 CSS px.
test('the toolbar fits at maximum zoom, in a long locale, at the cap', async ({ app, page }) => {
  await minimumSize(app, page)
  await widenSidebarToCap(page)
  await switchToPseudolocale(app, page)
  await setZoom(app, page, 2.5)

  // Proves the zoom took, so an ignored setZoomLevel cannot pass as the test above.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.clientWidth))
    .toBeLessThan(800)
  await expect.poll(() => hiddenInBar(page)).toBe(0)
})
