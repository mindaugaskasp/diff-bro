import { test, expect } from './fixtures.mjs'

// Choosing a tab marks it with its colour, ground and underline. Its label keeps
// its place and its weight, so the text does not shift under the pointer.

const tabs = (page) => page.locator('.diff-tabs .tab')
const addTab = (page) =>
  page.locator('.diff-tabs').getByRole('button', { name: 'New comparison', exact: true })

const labelOf = (page, n) =>
  tabs(page)
    .nth(n)
    .locator('.name')
    .evaluate((el) => {
      const box = el.getBoundingClientRect()
      return { left: box.left, width: box.width, weight: getComputedStyle(el).fontWeight }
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

const boxOf = (locator) =>
  locator.evaluate((el) => {
    const box = el.getBoundingClientRect()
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
    (el) => el.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(el).paddingLeft)
  )
  expect(Math.abs(textLeft - label.left)).toBeLessThan(1)
  const room = await field.evaluate((el) => {
    const probe = document.createElement('span')
    probe.style.font = getComputedStyle(el).font
    probe.textContent = '0'.repeat(20)
    document.body.append(probe)
    const twentyCh = probe.getBoundingClientRect().width
    probe.remove()
    return el.clientWidth - twentyCh
  })
  expect(room, 'the field holds twenty characters however short the name').toBeGreaterThanOrEqual(0)
})
