import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'

// A chosen tab is marked by colour, ground and underline; its label never moves or reweighs.

const tabs = (page: Page): Locator => page.locator('.diff-tabs .tab')
const addTab = (page: Page): Locator =>
  page.locator('.diff-tabs').getByRole('button', { name: 'New comparison', exact: true })

interface LabelBox {
  readonly left: number
  readonly width: number
  readonly weight: string
}

const labelOf = (page: Page, index: number): Promise<LabelBox> =>
  tabs(page)
    .nth(index)
    .locator('.name')
    .evaluate((label) => {
      const box = label.getBoundingClientRect()
      return { left: box.left, width: box.width, weight: getComputedStyle(label).fontWeight }
    })

test('a tab’s label keeps its place and weight when the tab is chosen', async ({ page }) => {
  await addTab(page).click()
  await addTab(page).click()
  await expect(tabs(page)).toHaveCount(2)
  await expect(tabs(page).nth(0)).not.toHaveClass(/active/)
  await page.mouse.move(0, 400)
  const resting = await labelOf(page, 0)

  await tabs(page).nth(0).locator('.tab-open').click()
  await expect(tabs(page).nth(0)).toHaveClass(/active/)
  await page.mouse.move(0, 400)
  const chosen = await labelOf(page, 0)

  expect(chosen).toEqual(resting)
})

interface Span {
  readonly left: number
  readonly width: number
}

const boxOf = (locator: Locator): Promise<Span> =>
  locator.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return { left: box.left, width: box.width }
  })

test('renaming a tab in place keeps the tab’s size and the text where it was', async ({ page }) => {
  await addTab(page).click()
  await addTab(page).click()
  const tab = tabs(page).nth(0)
  await tab.locator('.tab-open').click()
  await page.mouse.move(0, 400)
  const resting = await boxOf(tab)
  const label = await boxOf(tab.locator('.name'))

  await tab.locator('.tab-open').dblclick()
  const field = tab.locator('.tab-rename')
  await expect(field).toBeFocused()
  expect(await boxOf(tab)).toEqual(resting)
  const textLeft = await field.evaluate(
    (input) =>
      input.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(input).paddingLeft)
  )
  expect(Math.abs(textLeft - label.left)).toBeLessThan(1)
  const room = await field.evaluate((input) => {
    const probe = document.createElement('span')
    probe.style.font = getComputedStyle(input).font
    probe.textContent = '0'.repeat(20)
    document.body.append(probe)
    const twentyCh = probe.getBoundingClientRect().width
    probe.remove()
    return input.clientWidth - twentyCh
  })
  expect(room, 'the field holds twenty characters however short the name').toBeGreaterThanOrEqual(0)
})
