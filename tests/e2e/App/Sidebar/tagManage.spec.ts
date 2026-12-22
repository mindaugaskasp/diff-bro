import type { Locator, Page } from '@playwright/test'
import { type Box, boxOf } from '../../Support/boxOf.ts'
import { inStores } from '../../Support/dialogOpeners.ts'
import { expect, showPanel, test } from '../../Support/fixtures.ts'
import { afterTwoFrames } from '../../Support/frames.ts'

// Enough tags that the list scrolls: the last header then has no room under it.
const TAGS = Array.from(
  { length: 24 },
  (_unused, place) => `tag-${String(place + 1).padStart(2, '0')}`
)
const FIRST = 'tag-01'
const LAST = 'tag-24'
const NEAR = 6
const PANELS = ['snippets', 'diffs'] as const

const SEED = `
  const snippets = st('snippets')
  const vault = st('vault')
  for (const tag of a) {
    await snippets.create({ name: 'note ' + tag, content: 'body', tags: [tag], shouldMark: false })
    await vault.save('diff ' + tag, null, { mode: 'paste', pasteLeft: 'a', pasteRight: 'b' }, [tag])
  }
  const pinned = await snippets.create({ name: 'pinned', content: 'body', tags: [a[0]], shouldMark: false })
  await snippets.toggleFavorite(pinned)
`

const header = (page: Page, tag: string): Locator =>
  page.locator(`.usb-scroll .ts-head[data-path="${tag}"]`)
const moreOf = (page: Page, tag: string): Locator =>
  page.locator(`.usb-scroll .tag-section:has(> .ts-head[data-path="${tag}"]) > .ts-more`)
const popover = (page: Page): Locator => page.locator('.manage')

async function seedLibrary(page: Page, panel: string): Promise<void> {
  await inStores(page, SEED, TAGS)
  await showPanel(page, panel)
  await expect(header(page, FIRST)).toBeVisible()
}

const viewOf = (page: Page): Promise<{ width: number; height: number }> =>
  page.evaluate(() => ({ width: innerWidth, height: innerHeight }))

async function expectInsideWindow(page: Page, box: Box): Promise<void> {
  const view = await viewOf(page)
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(view.width)
  expect(box.y + box.height).toBeLessThanOrEqual(view.height)
}

// On main the popover is pinned to the sidebar's bottom left, whatever was pressed: for a
// header at y≈235 in an 800px window it opens around y=580–780.
for (const panel of PANELS) {
  test(`${panel}: Manage tag opens under the header that was right-clicked`, async ({ page }) => {
    await seedLibrary(page, panel)
    await header(page, FIRST).click({ button: 'right' })
    await expect(popover(page)).toBeVisible()
    const [head, sheet] = [await boxOf(header(page, FIRST)), await boxOf(popover(page))]
    expect(Math.abs(sheet.y - (head.y + head.height))).toBeLessThanOrEqual(NEAR)
    expect(sheet.x).toBeGreaterThanOrEqual(head.x)
    expect(sheet.x).toBeLessThanOrEqual(head.x + 48)
    await expectInsideWindow(page, sheet)
    await expect(popover(page).getByRole('textbox', { name: 'Tag name' })).toBeFocused()
  })

  test(`${panel}: with no room under its header, Manage tag opens above it`, async ({ page }) => {
    await seedLibrary(page, panel)
    await header(page, LAST).scrollIntoViewIfNeeded()
    await page.locator('.usb-scroll').evaluate((scroller) => {
      scroller.scrollTo(0, scroller.scrollHeight)
    })
    await afterTwoFrames(page)
    await header(page, LAST).click({ button: 'right' })
    await expect(popover(page)).toBeVisible()
    const [head, sheet] = [await boxOf(header(page, LAST)), await boxOf(popover(page))]
    expect(Math.abs(sheet.y + sheet.height - head.y)).toBeLessThanOrEqual(NEAR)
    await expectInsideWindow(page, sheet)
  })
}

test('a hovered tag header shows a button that opens Manage tag under itself', async ({ page }) => {
  await seedLibrary(page, 'snippets')
  const head = header(page, FIRST)
  const parts = [head, head.locator('.ts-label'), head.locator('.ts-chev')]
  await head.scrollIntoViewIfNeeded()
  await page.mouse.move(700, 500)
  await afterTwoFrames(page)
  await expect(moreOf(page, FIRST)).toHaveCSS('opacity', '0')
  const resting = await Promise.all(parts.map((part) => boxOf(part)))

  await head.hover()
  await afterTwoFrames(page)
  await expect(moreOf(page, FIRST)).toHaveCSS('opacity', '1')
  expect(await Promise.all(parts.map((part) => boxOf(part)))).toEqual(resting)
  const [button, bar] = [await boxOf(moreOf(page, FIRST)), await boxOf(head)]
  expect(button.height).toBe(20)
  expect(button.y).toBeGreaterThanOrEqual(bar.y)
  expect(button.y + button.height).toBeLessThanOrEqual(bar.y + bar.height)

  await moreOf(page, FIRST).click()
  await expect(popover(page)).toBeVisible()
  await expect(head).toHaveAttribute('aria-expanded', 'true')
  const sheet = await boxOf(popover(page))
  expect(Math.abs(sheet.y - (bar.y + bar.height))).toBeLessThanOrEqual(NEAR)
  expect(Math.abs(sheet.x - button.x)).toBeLessThanOrEqual(1)
  await expectInsideWindow(page, sheet)
  await expect(popover(page).getByRole('textbox', { name: 'Tag name' })).toHaveValue(FIRST)
})

test('a collapsed header keeps its count where it was when hovered', async ({ page }) => {
  await seedLibrary(page, 'snippets')
  const head = header(page, FIRST)
  await head.click()
  await expect(head).toHaveAttribute('aria-expanded', 'false')
  await page.mouse.move(700, 500)
  await afterTwoFrames(page)
  const resting = await boxOf(head.locator('.ts-count'))
  await head.hover()
  await afterTwoFrames(page)
  expect(await boxOf(head.locator('.ts-count'))).toEqual(resting)
})

test('the pinned group and Untagged offer no Manage tag button', async ({ page }) => {
  await seedLibrary(page, 'snippets')
  await inStores(page, `await st('snippets').create({ name: 'loose', content: 'body' })`)
  await expect(header(page, '★')).toBeVisible()
  await expect(header(page, '∅')).toBeVisible()
  await expect(moreOf(page, '★')).toHaveCount(0)
  await expect(moreOf(page, '∅')).toHaveCount(0)
  await header(page, '★').click({ button: 'right' })
  await expect(popover(page)).toHaveCount(0)
})

// Each control's edges against the popover's padding box.
const strays = (sheet: Locator): Promise<string[]> =>
  sheet.evaluate((panel) => {
    const style = getComputedStyle(panel)
    const box = panel.getBoundingClientRect()
    const left = box.left + Number.parseFloat(style.paddingLeft)
    const right = box.right - Number.parseFloat(style.paddingRight)
    return [...panel.querySelectorAll('button, input')].flatMap((control) => {
      const edge = control.getBoundingClientRect()
      const isInside = edge.left >= left - 0.5 && edge.right <= right + 0.5
      const over = Math.round(edge.right - right)
      return isInside
        ? []
        : [`${control.textContent.trim() || control.tagName} by ${String(over)}px`]
    })
  })

// On main, at 1× and 2×, Rename ends at 278px and the popover at 248px: it leaves the popover
// by 30px and its padding by 42px; en-XA's longer labels leave it by more.
for (const locale of ['en', 'en-XA']) {
  test(`every control of Manage tag lies inside it in ${locale}`, async ({ page }) => {
    await seedLibrary(page, 'snippets')
    await inStores(page, `st('settings').setLocale(a)`, locale)
    await header(page, FIRST).click({ button: 'right' })
    const sheet = popover(page)
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('.manage-actions button')).toHaveCount(3)
    expect(await strays(sheet)).toEqual([])
    await expectInsideWindow(page, await boxOf(sheet))
    const rows = await sheet
      .locator('.manage-actions button')
      .evaluateAll(
        (buttons) =>
          new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().top))).size
      )
    expect(rows).toBe(1)
    const title = sheet.locator('.manage-title')
    await expect(title).toHaveCSS('text-transform', 'none')
  })
}
