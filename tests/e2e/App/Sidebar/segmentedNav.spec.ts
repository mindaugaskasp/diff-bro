import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'

const nav = (page: Page): Locator => page.locator('.sidebar-nav')
const segment = (page: Page, panel: string): Locator => nav(page).locator(`[data-value="${panel}"]`)
const aside = (page: Page): Locator => page.locator('aside.saved')

async function boxOf(
  box: Locator
): Promise<{ x: number; y: number; width: number; height: number }> {
  const bounds = await box.boundingBox()
  if (bounds === null) throw new Error('a sidebar part is off screen')
  return bounds
}

test('five places, in a fixed order, at the top of the sidebar; no rail', async ({ page }) => {
  const order = await nav(page)
    .locator('[data-value]')
    .evaluateAll((places) => places.map((place) => place.dataset['value'] ?? ''))
  expect(order).toEqual(['home', 'diffs', 'snippets', 'tools', 'keys'])
  await expect(page.locator('.rail')).toHaveCount(0)

  for (const panel of order) {
    await segment(page, panel).click()
    await expect(segment(page, panel)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator(`.usb-panel[data-panel="${panel}"]`)).toBeVisible()
  }
})

test('the segmented band lines up with the top bar across the divider', async ({ page }) => {
  const [navBox, barBox] = await Promise.all([boxOf(nav(page)), boxOf(page.locator('.topbar'))])
  expect(Math.abs(navBox.y + navBox.height - (barBox.y + barBox.height))).toBeLessThanOrEqual(1)
})

test('each place is a 16px icon in a 20px segment, with no overflow', async ({ page }) => {
  const shapes = await nav(page)
    .locator('.seg-opt')
    .evaluateAll((options) =>
      options.map((option) => {
        const glyph = option.querySelector('.app-icon')
        if (glyph === null) throw new Error('a segment has no icon')
        const icon = glyph.getBoundingClientRect()
        return {
          icon: [icon.width, icon.height],
          height: option.getBoundingClientRect().height,
          fontSize: getComputedStyle(option).fontSize,
          isOverflowing: option.scrollWidth > option.clientWidth
        }
      })
    )
  for (const shape of shapes) {
    expect(shape).toEqual({ icon: [16, 16], height: 20, fontSize: '11px', isOverflowing: false })
  }
})

test('arrow keys move between the segments', async ({ page }) => {
  await segment(page, 'snippets').click()
  await page.keyboard.press('ArrowRight')
  await expect(segment(page, 'tools')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('ArrowLeft')
  await expect(segment(page, 'snippets')).toHaveAttribute('aria-pressed', 'true')
})

test('Trusted keys is a segment, and Security lists Add Trusted Key… behind no submenu', async ({
  page
}) => {
  await segment(page, 'keys').click()
  await expect(page.locator('.usb-panel[data-panel="keys"]')).toBeVisible()
  await page.locator('.menubar').getByRole('menuitem', { name: 'Security', exact: true }).click()
  const menu = page.locator('.menubar .menu > .dropdown')
  await expect(menu.locator(':scope > .item')).toHaveText(['Add Trusted Key…'])
  await expect(menu.locator(':scope > .submenu > .item')).toHaveText(['My Key', 'Configuration'])
  await expect(menu.locator('.item', { hasText: 'Manage Trusted Keys' })).toHaveCount(0)
})

test('the top bar’s toggle hides the sidebar and brings it back, and the seam offers neither', async ({
  page
}) => {
  const hideButton = page.getByRole('button', { name: 'Hide the sidebar' })
  await expect(page.locator('.topbar > .sidebar-toggle:first-child')).toBeVisible()
  await page.locator('.usb-grip').hover()
  await expect(hideButton).toHaveCount(1)
  await hideButton.click()
  await expect.poll(async () => (await boxOf(aside(page))).width).toBeLessThan(2)
  await expect(nav(page)).toBeHidden()

  await page.getByRole('button', { name: 'Show the sidebar' }).click()
  await expect(nav(page)).toBeVisible()
  await expect.poll(async () => (await boxOf(aside(page))).width).toBeGreaterThan(300)
})

test('at its narrowest the sidebar keeps every segment inside the band, with even margins', async ({
  page
}) => {
  const grip = await boxOf(page.locator('.usb-grip'))
  const y = grip.y + grip.height / 2
  await page.mouse.move(grip.x + 3, y)
  await page.mouse.down()
  await page.mouse.move(grip.x - 400, y, { steps: 8 })
  await page.mouse.up()

  for (const panel of ['home', 'snippets', 'keys']) {
    await segment(page, panel).click()
    const band = await boxOf(nav(page))
    const track = await boxOf(nav(page).locator('.seg'))
    const left = track.x - band.x
    const right = band.x + band.width - (track.x + track.width)
    expect(
      Math.abs(left - right),
      `${panel}: ${String(left)} left, ${String(right)} right`
    ).toBeLessThanOrEqual(1)
    const isClipped = await nav(page)
      .locator('.seg-opt')
      .evaluateAll((options) => options.some((option) => option.scrollWidth > option.clientWidth))
    expect(isClipped, panel).toBe(false)
  }
})
