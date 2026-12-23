import type { Locator, Page } from '@playwright/test'
import { expect, showPanel, test } from '../../Support/fixtures.ts'

const LIBRARY_SIZE = 1000
// A sidebar's height of rows with the overscan on both sides; a thousand before.
const MOST_ROWS_DRAWN = 60

const rows = (page: Page): Locator => page.locator('.snippets-section .row')
const box = (page: Page): Locator => page.locator('.usb-scroll')

// Through the window's own stores: a thousand saves by hand would be the test.
async function seedLibrary(page: Page): Promise<void> {
  await showPanel(page, 'snippets')
  await expect(rows(page).first()).toBeVisible()
  await page.evaluate(async (size) => {
    const load: unknown = Reflect.get(window.api, 'storeLoad')
    const save: unknown = Reflect.get(window.api, 'storeSave')
    if (typeof load !== 'function' || typeof save !== 'function') throw new Error('no stores')
    const held: unknown = JSON.parse(String(await Reflect.apply(load, window.api, ['snippets'])))
    const entries: unknown = Reflect.get(Object(held), 'entries')
    if (!Array.isArray(entries)) throw new Error('the snippets store holds no entries')
    const stored: unknown[] = entries
    const stamp = Date.now()
    const seeded = Array.from({ length: size }, (_entry, place) =>
      Object.assign({}, stored[0], {
        id: `seeded-${String(place)}`,
        name: `Seeded note ${String(place)}`,
        favorite: false,
        tags: [`tag-${String(place % 40)}`],
        createdAt: stamp - place * 1000,
        updatedAt: stamp - place * 1000
      })
    )
    const next = JSON.stringify(Object.assign({}, held, { entries: [...stored, ...seeded] }))
    await Reflect.apply(save, window.api, ['snippets', next])
  }, LIBRARY_SIZE)
  await page.reload()
}

// What is under the middle of the sidebar: a row or a header, never the gap
// that stands in for rows not drawn.
const middleOf = (page: Page): Promise<string> =>
  box(page).evaluate((scrolling) => {
    const bounds = scrolling.getBoundingClientRect()
    const hit = document.elementFromPoint(
      bounds.left + bounds.width / 2,
      bounds.top + bounds.height / 2
    )
    return hit?.closest('.row, .ts-head, .ts-gap')?.className ?? ''
  })

test('a library of a thousand snippets draws only the rows in view', async ({ page }) => {
  await seedLibrary(page)
  await showPanel(page, 'snippets')
  await expect(page.locator('.snippets-section .count-chip').first()).toHaveText(/^1,?00\d$/)
  await expect(rows(page).first()).toBeVisible()
  expect(await rows(page).count()).toBeLessThan(MOST_ROWS_DRAWN)

  await page.getByPlaceholder('Search snippets').fill('seeded')
  await expect(page.locator('.snippets-section .ts-head')).toHaveCount(40)
  await expect(rows(page).first()).toBeVisible()
  expect(await rows(page).count()).toBeLessThan(MOST_ROWS_DRAWN)

  await box(page).evaluate((scrolling) => {
    scrolling.scrollTo({ top: scrolling.scrollHeight / 2 })
  })
  await expect.poll(() => middleOf(page)).toMatch(/row|ts-head/)
  expect(await rows(page).count()).toBeLessThan(MOST_ROWS_DRAWN)
})

test('a focused row stays where it is while the list scrolls away from it', async ({ page }) => {
  await seedLibrary(page)
  await showPanel(page, 'snippets')
  const entry = rows(page).filter({ hasText: 'Seeded note 0' }).locator('.entry')
  await entry.focus()
  await box(page).evaluate((scrolling) => {
    scrolling.scrollTo({ top: scrolling.scrollHeight })
  })
  await expect(rows(page).filter({ hasText: 'Seeded note 39' })).toHaveCount(0)
  await expect(entry).toBeFocused()
  expect(await rows(page).count()).toBeLessThan(MOST_ROWS_DRAWN)
})

test('Home draws fifty of a search’s matches and counts the rest', async ({ page }) => {
  await seedLibrary(page)
  await showPanel(page, 'home')
  await page.getByPlaceholder('Search everything').fill('seeded')
  await expect(page.locator('.home-more')).toHaveText('950 more')
  await expect(page.locator('.home-row')).toHaveCount(50)
})
