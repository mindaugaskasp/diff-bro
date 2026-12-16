import type { Locator, Page } from '@playwright/test'
import { expect, showPanel, test } from '../../Support/fixtures.ts'

interface DialogFit {
  readonly width: number
  readonly height: number
  readonly isScrolling: boolean
  readonly hasActionsInside: boolean
}

interface ToggleRow {
  readonly text: string
  readonly isBeside: boolean
  readonly isSameLine: boolean
}

const fit = (dialog: Locator): Promise<DialogFit> =>
  dialog.evaluate((panel) => {
    const box = panel.getBoundingClientRect()
    const actionRow = panel.querySelector('.dialog-actions')
    if (!actionRow) throw new Error('the dialog has no action row')
    const actions = actionRow.getBoundingClientRect()
    return {
      width: Math.round(box.width),
      height: Math.round(box.height),
      isScrolling: panel.scrollHeight > panel.clientHeight + 1,
      hasActionsInside: actions.bottom <= box.bottom + 0.5 && actions.top >= box.top
    }
  })

test('every tool opens at one size, and its actions stay in view', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 520 })
  await showPanel(page, 'tools')
  const tiles = page.locator('.tt-tile').filter({ hasNotText: 'Patch' })
  const names = await tiles.locator('.tt-name').allTextContents()
  expect(names.length).toBe(11)
  const sizes = new Set<string>()
  for (const name of names) {
    await tiles.filter({ hasText: name }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const shape = await fit(dialog)
    expect(shape.isScrolling, name).toBe(false)
    expect(shape.hasActionsInside, name).toBe(true)
    sizes.add(`${String(shape.width)}×${String(shape.height)}`)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  }
  expect([...sizes]).toHaveLength(1)
})

test('a tool whose result outgrows the window scrolls its body, not the dialog', async ({
  page
}) => {
  await page.setViewportSize({ width: 1100, height: 420 })
  await showPanel(page, 'tools')
  await page.locator('.tt-tile', { hasText: 'JSON' }).click()
  const dialog = page.getByRole('dialog', { name: 'JSON' })
  await dialog
    .getByRole('textbox')
    .first()
    .fill(JSON.stringify({ replicas: 3, image: 'api:1.42', env: 'production', tiers: [1, 2, 3] }))
  await expect(dialog.locator('.dialog-body')).toBeVisible()
  const shape = await fit(dialog)
  expect(shape.isScrolling).toBe(false)
  expect(shape.hasActionsInside).toBe(true)
  expect(
    await dialog.locator('.dialog-body').evaluate((body) => body.scrollHeight > body.clientHeight)
  ).toBe(true)
})

test('a dialog is a sheet with quiet fields', async ({ page }) => {
  await showPanel(page, 'tools')
  await page.locator('.tt-tile', { hasText: 'Epoch' }).click()
  const dialog = page.getByRole('dialog', { name: 'Epoch' })
  const look = await dialog.evaluate((panel) => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const style = getComputedStyle(panel)
    const input = panel.querySelector('input, textarea')
    if (!input) throw new Error('the dialog has no field')
    const field = getComputedStyle(input)
    const probe = document.createElement('div')
    probe.style.background = 'var(--bg-raised)'
    document.body.append(probe)
    const raised = getComputedStyle(probe).backgroundColor
    probe.remove()
    return {
      face: style.backgroundColor,
      raised,
      edge: style.borderTopColor,
      fieldEdge: field.borderTopColor
    }
  })
  expect(look.face).toBe(look.raised)
  expect(look.edge).toBe('rgba(0, 0, 0, 0)')
  expect(look.fieldEdge).toBe('rgba(0, 0, 0, 0)')
})

test('a form dialog keeps its buttons in view on a short window', async ({ page }) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('{\n  "a": 1\n}')
  await page.getByPlaceholder('Paste or type the changed text').fill('{\n  "a": 2\n}')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.setViewportSize({ width: 1100, height: 300 })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await expect(dialog).toBeVisible()
  const shape = await fit(dialog)
  expect(shape.isScrolling).toBe(false)
  expect(shape.hasActionsInside).toBe(true)
})

const openTool = async (page: Page, name: string): Promise<Locator> => {
  await page.locator('.tt-tile').filter({ hasText: name }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  return dialog
}

const toggleRows = (dialog: Locator): Promise<ToggleRow[]> =>
  dialog.evaluate((panel) =>
    [...panel.querySelectorAll('.dialog-body label:has(> input[type="checkbox"])')].map((label) => {
      const checkbox = label.querySelector('input')
      if (!checkbox || !label.lastChild) throw new Error('a toggle row has no box or no word')
      const box = checkbox.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(label.lastChild)
      const word = range.getBoundingClientRect()
      return {
        text: label.textContent.trim(),
        isBeside: box.right <= word.left,
        isSameLine: box.top < word.bottom && word.top < box.bottom
      }
    })
  )

for (const name of ['Base64', 'Checksum', 'Lines']) {
  test(`${name}'s checkboxes sit beside their labels`, async ({ page }) => {
    await showPanel(page, 'tools')
    const rows = await toggleRows(await openTool(page, name))
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows)
      expect(row, row.text).toMatchObject({ isBeside: true, isSameLine: true })
  })
}

for (const [name, box] of [
  ['Base64', '.tb-text'],
  ['Lines', '.tln-text'],
  ['URL', '.tur-out']
] as const) {
  test(`${name}'s result keeps its height from empty to one line`, async ({ page }) => {
    await showPanel(page, 'tools')
    const dialog = await openTool(page, name)
    const output = dialog.locator(box)
    const empty = await output.evaluate((shown) => shown.getBoundingClientRect().height)
    await dialog.locator('textarea').first().fill('a')
    await expect(output).not.toBeEmpty()
    const filled = await output.evaluate((shown) => shown.getBoundingClientRect().height)
    expect(filled).toBe(empty)
  })
}
