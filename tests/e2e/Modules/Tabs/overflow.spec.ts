import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'

const bar = (page: Page): Locator => page.locator('.topbar')
const track = (page: Page): Locator => page.locator('.diff-tabs .track')
const tabs = (page: Page): Locator => page.locator('.diff-tabs .tab')
const chevrons = (page: Page): Locator => page.locator('.diff-tabs .scroll')

async function addTabs(page: Page, count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    if (i > 0) await bar(page).getByRole('button', { name: 'New comparison' }).click()
    await page.getByRole('button', { name: 'Paste mode' }).click()
    await page.getByPlaceholder('Paste or type the original text').fill(`left ${String(i)}`)
    await page.getByPlaceholder('Paste or type the changed text').fill(`right ${String(i)}`)
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
  }
  await expect(tabs(page)).toHaveCount(count)
}

const tabWidths = (page: Page): Promise<number[]> =>
  tabs(page).evaluateAll((shown) => shown.map((tab) => tab.getBoundingClientRect().width))

const activeIndex = (page: Page): Promise<number> =>
  tabs(page).evaluateAll((shown) => shown.findIndex((tab) => tab.classList.contains('active')))

const isActiveTabInView = (page: Page): Promise<boolean> =>
  page.locator('.diff-tabs .tab.active').evaluate((active) => {
    const strip = active.closest('.track')
    if (strip === null) throw new Error('the active tab is outside the track')
    const trackRect = strip.getBoundingClientRect()
    const rect = active.getBoundingClientRect()
    return rect.left >= trackRect.left - 1 && rect.right <= trackRect.right + 1
  })

test('more than six comparisons can be open at once', async ({ page }) => {
  await addTabs(page, 9)
  await expect(tabs(page)).toHaveCount(9)
})

// Held unconditionally, the floor padded a lone tab to 20ch and it read as a stray empty one.
test('a single tab is sized to its name, not to the floor', async ({ page }) => {
  await addTabs(page, 1)
  await expect(tabs(page)).toHaveCount(1)
  const only = await tabs(page)
    .first()
    .evaluate((tab) => tab.getBoundingClientRect().width)
  expect(only).toBeLessThan(126)

  await bar(page).getByRole('button', { name: 'New comparison' }).click()
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('a second one')
  await expect(tabs(page)).toHaveCount(2)
  expect(Math.min(...(await tabWidths(page)))).toBeGreaterThan(90)
})

test('a few tabs neither scroll nor show chevrons', async ({ page }) => {
  await addTabs(page, 3)
  await expect(chevrons(page)).toHaveCount(0)
})

// Without the floor the labels grind down to a couple of characters and every tab reads the same.
test('tabs stop shrinking at a readable width instead of vanishing', async ({ page }) => {
  await addTabs(page, 12)
  expect(Math.min(...(await tabWidths(page)))).toBeGreaterThan(90)
})

test('past the floor the strip scrolls, and the chevrons appear', async ({ page }) => {
  await addTabs(page, 12)
  await expect(chevrons(page)).toHaveCount(2)

  const isOverflowing = await track(page).evaluate(
    (strip) => strip.scrollWidth > strip.clientWidth + 1
  )
  expect(isOverflowing).toBe(true)
})

// A 10px scrollbar in a 30px band would eat a third of the row and cover the accent rule.
test('the scrolling track shows no scrollbar of its own', async ({ page }) => {
  await addTabs(page, 12)
  const gap = await track(page).evaluate((strip) => {
    if (!(strip instanceof HTMLElement)) throw new Error('the track is not an HTML element')
    return strip.offsetHeight - strip.clientHeight
  })
  expect(gap).toBe(0)
})

// Panning the strip away from the tab you are on made scrolling feel disconnected from it.
test('the chevrons move the active comparison and bring it into view', async ({ page }) => {
  await addTabs(page, 12)
  const prev = page.getByRole('button', { name: 'Previous comparison' })
  const next = page.getByRole('button', { name: 'Next comparison' })

  expect(await activeIndex(page)).toBe(11)
  await expect(next).toBeDisabled()
  await expect(prev).toBeEnabled()

  await prev.click()
  await expect.poll(() => activeIndex(page)).toBe(10)
  await expect(next).toBeEnabled()

  for (let i = 0; i < 8; i++) await prev.click()
  await expect.poll(() => activeIndex(page)).toBe(2)
  expect(await isActiveTabInView(page)).toBe(true)

  // It stops at the first tab rather than wrapping round.
  while (await prev.isEnabled()) await prev.click()
  await expect.poll(() => activeIndex(page)).toBe(0)
  await expect(prev).toBeDisabled()
})

// A full strip creates a tab off its right edge, so opening one must reveal it.
test('a newly opened tab is scrolled into view', async ({ page }) => {
  await addTabs(page, 12)
  expect(await isActiveTabInView(page)).toBe(true)
})

test('the bar keeps one unbroken keyline under the whole strip', async ({ page }) => {
  await addTabs(page, 12)
  const keyline = await bar(page).evaluate((band) => {
    const style = getComputedStyle(band)
    return { width: style.borderBottomWidth, style: style.borderBottomStyle }
  })
  expect(keyline.style).toBe('solid')
  expect(parseFloat(keyline.width)).toBeGreaterThan(0)
})

// The floor widens a tab past its label, and that padding once belonged to the row, not the button.
test('clicking anywhere on a tab activates it', async ({ page }) => {
  // Three, so all of them fit beside the actions without the strip scrolling.
  await addTabs(page, 3)

  for (const index of [0, 2, 1]) {
    const box = await tabs(page).nth(index).boundingBox()
    if (box === null) throw new Error(`tab ${String(index)} is not on screen`)
    await page.mouse.click(box.x + 6, box.y + box.height / 2)
    await expect.poll(() => activeIndex(page)).toBe(index)
  }
})
