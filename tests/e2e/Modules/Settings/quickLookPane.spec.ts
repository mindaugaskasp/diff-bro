import type { Locator } from '@playwright/test'
import { expect, openSettingsPage, test } from '../../Support/fixtures.ts'

const topOf = async (target: Locator): Promise<number> => {
  const box = await target.boundingBox()
  if (box === null) throw new Error('the row is not drawn')
  return box.y
}

test('the shortcut field has a name, its instruction under it, and compact says what it is', async ({
  page
}) => {
  const dialog = await openSettingsPage(page, 'Quick look-up')
  const pane = dialog.locator('.settings-pane')
  await expect(pane.locator('.dialog-note')).toHaveText(
    'A floating search for any snippet or saved diff. It works while Diff Bro is minimised.'
  )
  await expect(pane.locator('.capture-label')).toHaveText('Shortcut')
  await expect(pane.getByRole('button', { name: /^Shortcut / })).toHaveClass(/capture-field/)
  await expect(pane.locator('.capture-note')).toHaveText('Click the field, then press the keys.')
  await expect(pane.locator('.setting-toggle + .setting-note')).toHaveText(
    'Opens as the search field alone. ↓ shows the list.'
  )

  const [label, field, note] = await Promise.all(
    ['.capture-label', '.capture-field', '.capture-note'].map((part) => topOf(pane.locator(part)))
  )
  expect(label).toBeLessThan(field ?? 0)
  expect(field).toBeLessThan(note ?? 0)
})

test('nothing below the shortcut field moves while a shortcut is captured or refused', async ({
  page
}) => {
  const dialog = await openSettingsPage(page, 'Quick look-up')
  const pane = dialog.locator('.settings-pane')
  const compact = pane.locator('.setting-toggle')
  const resting = await topOf(compact)

  await pane.locator('.capture-field').click()
  await expect(pane.locator('.capture-field')).toHaveClass(/capturing/)
  expect(await topOf(compact)).toBe(resting)

  await page.keyboard.press('k')
  await expect(pane.locator('.capture-note')).toHaveText(
    'Hold a modifier (Ctrl/Cmd, Alt, or Shift) and press a key.'
  )
  expect(await topOf(compact)).toBe(resting)
  await page.keyboard.press('Escape')
})
