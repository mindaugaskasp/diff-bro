import type { Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'
import { inStores } from '../../Support/dialogOpeners.ts'

async function newComparison(page: Page): Promise<void> {
  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
    .click()
  await page.locator('.start-surface').getByRole('button', { name: 'Paste mode' }).click()
}

test('the start screen draws no comparison controls, and the band keeps its height', async ({
  page
}) => {
  const before = await boxOf(page.locator('.topbar'))
  await expect(page.locator('.start-surface')).toBeVisible()
  await expect(page.locator('.toolbar [data-action]')).toHaveCount(0)
  await expect(page.locator('.toolbar').getByRole('button', { name: 'View' })).toHaveCount(0)
  await page.locator('.start-surface').getByRole('button', { name: 'Paste mode' }).click()
  await expect(page.locator('.toolbar [data-action="save"]')).toBeVisible()
  expect((await boxOf(page.locator('.topbar'))).height).toBe(before.height)
})

test('the tabs and the actions share one row above the comparison', async ({ page }) => {
  await newComparison(page)
  const bar = page.locator('.topbar')
  await expect(bar.locator('.diff-tabs')).toBeVisible()
  await expect(bar.locator('.toolbar')).toBeVisible()
  await expect(page.locator('.app > .toolbar')).toHaveCount(0)

  const add = await boxOf(bar.locator('.diff-tabs .add'))
  const save = await boxOf(bar.getByRole('button', { name: 'Save', exact: true }))
  expect(Math.abs(add.y + add.height / 2 - (save.y + save.height / 2))).toBeLessThanOrEqual(1)
})

// A control as tall as the band reads as part of its frame.
test('every button in the top row keeps clear of its edges', async ({ page }) => {
  await newComparison(page)
  const bar = await boxOf(page.locator('.topbar'))
  const boxes = await page.locator('.topbar .btn:visible').evaluateAll((els) =>
    els.map((element) => {
      const box = element.getBoundingClientRect()
      return { top: box.top, bottom: box.bottom }
    })
  )
  expect(boxes.length).toBeGreaterThan(3)
  for (const box of boxes) {
    expect(box.top - bar.y).toBeGreaterThanOrEqual(2)
    expect(bar.y + bar.height - box.bottom).toBeGreaterThanOrEqual(2)
  }
})

test('every action but Save and Share is its icon, named for assistive tech', async ({ page }) => {
  await newComparison(page)
  const actions = page.locator('.toolbar .btn:visible')
  await expect(actions.first()).toBeVisible()
  for (const button of await actions.all()) {
    const isPrimary = await button.evaluate((element) => element.classList.contains('btn-primary'))
    const text = (await button.innerText()).trim()
    const name = await button.getAttribute('aria-label')
    if (isPrimary) expect(text).toBe('Save')
    else if (name === 'Share') expect(text).toBe('Share')
    else {
      expect(text, 'an action other than Save and Share draws no word').toBe('')
      expect(name).toBeTruthy()
    }
  }
})

test('a toolbar glyph is 16px in a 26px button', async ({ page }) => {
  await newComparison(page)
  const shapes = await page.locator('.toolbar .btn-square:visible').evaluateAll((buttons) =>
    buttons.map((button) => {
      const glyph = button.querySelector('.app-icon')?.getBoundingClientRect()
      return [glyph?.width, glyph?.height, button.getBoundingClientRect().height]
    })
  )
  expect(shapes.length).toBeGreaterThan(2)
  for (const shape of shapes) expect(shape).toEqual([16, 16, 26])
})

test('with the tabs in a column the bar keeps its height, clear of every button', async ({
  page
}) => {
  await inStores(page, `st('settings').setTabPlacement('left')`)
  await expect(page.locator('.topbar .diff-tabs')).toHaveCount(0)
  const bar = await boxOf(page.locator('.topbar'))
  const nav = await boxOf(page.locator('.sidebar-nav'))
  expect(Math.abs(bar.y + bar.height - (nav.y + nav.height))).toBeLessThanOrEqual(1)
  const boxes = await page.locator('.topbar .btn:visible').evaluateAll((els) =>
    els.map((element) => {
      const box = element.getBoundingClientRect()
      return { top: box.top, bottom: box.bottom }
    })
  )
  for (const box of boxes) {
    expect(box.top - bar.y).toBeGreaterThanOrEqual(2)
    expect(bar.y + bar.height - box.bottom).toBeGreaterThanOrEqual(2)
  }
})
