import type { Page } from '@playwright/test'
import { COMMANDS } from '../../../../src/Modules/Cli/Domain/Help/commands.ts'
import { THEMES } from '../../../../src/Modules/Settings/Domain/Theme/themes.ts'
import { expect, openMenu, openSettingsPage, test } from '../../Support/fixtures.ts'

// Labels-sized chips wrapped ragged, and `.dialog label` is a column, so `align-items: center`
// centred the Language row horizontally. Asserted by measurement, not a screenshot.

const openAppearance = async (page: Page): Promise<void> => {
  await openSettingsPage(page, 'Appearance')
  await page.locator('.theme-tile').first().waitFor()
}

// Counted from the registry: adding a theme must not fail an unrelated spec.
test('every theme cell is the same width', async ({ page }) => {
  await openAppearance(page)
  const widths = await page
    .locator('.theme-tile')
    .evaluateAll((tiles) => tiles.map((tile) => Math.round(tile.getBoundingClientRect().width)))
  expect(widths.length).toBe(THEMES.length + 1)
  expect(new Set(widths).size).toBe(1)
})

test('the cells line up in columns rather than wrapping ragged', async ({ page }) => {
  await openAppearance(page)
  const lefts = await page
    .locator('.theme-tile')
    .evaluateAll((tiles) => tiles.map((tile) => Math.round(tile.getBoundingClientRect().left)))
  const columns = [...new Set(lefts)].toSorted((a, b) => a - b)
  expect(columns.length).toBeLessThanOrEqual(7)
  const gaps = columns.slice(1).map((x, index) => x - (columns[index] ?? Number.NaN))
  for (const gap of gaps) expect(Math.abs(gap - (gaps[0] ?? Number.NaN))).toBeLessThanOrEqual(1)
})

test('every heading and label in the pane shares one left edge', async ({ page }) => {
  await openAppearance(page)
  const lefts = await page.evaluate(() => {
    const pane = document.querySelector('.settings-appearance')
    if (pane === null) throw new Error('no Appearance pane')
    const seen = [...pane.querySelectorAll('h4, .group-label, .row > span:first-child')]
    return seen.map((label) => ({
      text: label.textContent.trim().slice(0, 24),
      left: Math.round(label.getBoundingClientRect().left)
    }))
  })
  expect(lefts.length).toBeGreaterThanOrEqual(5)
  const edge = lefts[0]?.left ?? Number.NaN
  for (const label of lefts) expect(Math.abs(label.left - edge)).toBeLessThanOrEqual(1)
})

test('picking a theme selects exactly one cell and applies it', async ({ page }) => {
  await openAppearance(page)
  await page.locator('.theme-tile', { hasText: 'Nord' }).click()
  await expect(page.locator('.theme-tile.active')).toHaveCount(1)
  await expect(page.locator('.theme-tile.active')).toContainText('Nord')
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset['theme']))
    .toBe('nord')
})

// An overlay scrollbar takes no layout width and painted over the rightmost tile. The padding is
// asserted because a gap alone cannot fail on Linux, whose classic 10px bar already supplies it.
test('content stays clear of the pane scrollbar', async ({ page }) => {
  await openAppearance(page)
  const seen = await page.locator('.settings-pane').evaluate((pane) => {
    const style = getComputedStyle(pane)
    const bounds = pane.getBoundingClientRect()
    const rightmost = Math.max(
      ...[...pane.querySelectorAll('.theme-tile, .row, h4')].map(
        (part) => part.getBoundingClientRect().right
      )
    )
    return {
      isScrolling: pane.scrollHeight > pane.clientHeight,
      padding: Number.parseFloat(style.paddingRight),
      bar: pane instanceof HTMLElement ? pane.offsetWidth - pane.clientWidth : 0,
      clear: bounds.right - rightmost
    }
  })
  expect(seen.isScrolling).toBe(true)
  expect(seen.padding).toBeGreaterThanOrEqual(8)
  expect(seen.clear).toBeGreaterThanOrEqual(seen.padding + seen.bar)
})

// The pane lists every subcommand the parser accepts, from the list the terminal help reads.
test('the Terminal menu opens Settings on the pane that documents the CLI', async ({ page }) => {
  await openMenu(page, 'Help', 'Terminal Commands & Setup')
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  await expect(page.locator('.settings-nav .nav-item.active')).toHaveText('Terminal')
  await expect(page.locator('.settings-nav [aria-expanded="true"]')).toHaveText('Integrations')

  const usages = await page.locator('.cli-list dt code').allTextContents()
  expect(usages).toContain('diffbro compare <file> [<file>]')
  expect(usages).toContain('diffbro clipboard save')
  expect(usages).toHaveLength(COMMANDS.length)
  expect(await page.locator('.cli-list dd').count()).toBe(usages.length)
})

// The pane was read into a ref once at setup, so asking from an already open Settings did nothing.
test('the Terminal menu switches panes when Settings is already open', async ({ page }) => {
  // Elsewhere the menu bar is inside the window, behind the modal backdrop: unreachable.
  test.skip(process.platform !== 'darwin', 'the in-window menu bar is behind the modal backdrop')
  await openSettingsPage(page, 'Storage')
  await expect(page.locator('.settings-nav .nav-item.active')).toHaveText('Storage')

  await openMenu(page, 'Help', 'Terminal Commands & Setup')
  await expect(page.locator('.settings-nav .nav-item.active')).toHaveText('Terminal')
  await expect(page.locator('.cli-list dt code').first()).toBeVisible()
})
