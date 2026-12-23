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

test('the edge handle hides the sidebar, and the left strip brings it back', async ({ page }) => {
  const hideButton = page.getByRole('button', { name: 'Hide the sidebar' })
  await page.locator('.usb-grip').hover()
  await expect(hideButton).toBeVisible()
  await hideButton.click()
  await expect.poll(async () => (await boxOf(aside(page))).width).toBeLessThan(2)
  await expect(nav(page)).toBeHidden()

  const show = page.getByRole('button', { name: 'Show the sidebar' })
  await page.locator('.sidebar-strip').hover()
  await show.click()
  await expect(nav(page)).toBeVisible()
  await expect.poll(async () => (await boxOf(aside(page))).width).toBeGreaterThan(300)
})

// Invisible until its seam is pointed at, so it must not take clicks meant for the rows beneath.
test('the hidden edge handle does not take clicks meant for the rows', async ({ page }) => {
  await page.mouse.move(600, 400)
  const hideButton = page.getByRole('button', { name: 'Hide the sidebar' })
  const box = await boxOf(hideButton)
  const isHit = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest('.sidebar-handle') !== null,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  )
  expect(isHit).toBe(false)
})
