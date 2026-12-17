import { expect, openSettingsPage, test } from '../../Support/fixtures.ts'

const LIMITS = [
  ['Text or code file', 'MB'],
  ['Spreadsheet', 'MB'],
  ['Snippet', 'KB'],
  ['Diff image height', 'px']
] as const

test('each limit is a plain name, and its field is named with its unit', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Limits')
  const pane = dialog.locator('.settings-pane')
  await expect(pane.getByRole('heading', { name: 'Limits', exact: true })).toBeVisible()
  await expect(pane.locator('.limits .row .name')).toHaveText(LIMITS.map(([name]) => name))
  await expect(pane.locator('.limits .row .unit')).toHaveText(LIMITS.map(([, unit]) => unit))
  for (const [name, unit] of LIMITS) {
    await expect(
      pane.getByRole('spinbutton', { name: `${name} ${unit}`, exact: true })
    ).toBeVisible()
  }
  await expect(pane.getByText(/Max /)).toHaveCount(0)
})

test('a unit follows its field in meta ink, and the fields stay in one column', async ({
  page
}) => {
  const dialog = await openSettingsPage(page, 'Limits')
  const rows = await dialog.locator('.settings-pane .limits').evaluate((limits) => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--text-meta)'
    limits.append(probe)
    const metaInk = getComputedStyle(probe).color
    probe.remove()
    return [...limits.querySelectorAll('.row')].map((row) => {
      const field = row.querySelector('input')
      const unit = row.querySelector('.unit')
      if (!field || !unit) throw new Error('a limit has no field or no unit')
      const fieldBox = field.getBoundingClientRect()
      const unitBox = unit.getBoundingClientRect()
      return {
        fieldRight: Math.round(fieldBox.right),
        gap: unitBox.left - fieldBox.right,
        isOnTheFieldsLine: unitBox.top >= fieldBox.top - 1 && unitBox.bottom <= fieldBox.bottom + 1,
        isMetaInk: getComputedStyle(unit).color === metaInk,
        width: row.getBoundingClientRect().width
      }
    })
  })
  expect(rows).toHaveLength(LIMITS.length)
  expect(new Set(rows.map((row) => row.fieldRight)).size).toBe(1)
  for (const row of rows) {
    expect(row.gap).toBeGreaterThan(0)
    expect(row.isOnTheFieldsLine).toBe(true)
    expect(row.isMetaInk).toBe(true)
    expect(row.width).toBeLessThanOrEqual(420)
  }
})

test('the rail names the shortcut page as its heading does', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Quick look-up')
  await expect(dialog.getByRole('heading', { name: 'Quick look-up' })).toBeVisible()
  await expect(
    dialog.locator('.settings-nav').getByRole('button', { name: 'Shortcuts', exact: true })
  ).toHaveCount(0)
})
