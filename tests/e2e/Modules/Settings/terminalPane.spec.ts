import type { Locator } from '@playwright/test'
import { expect, openSettingsPage, stubMessageBox, test } from '../../Support/fixtures.ts'

interface Sides {
  readonly top: number
  readonly bottom: number
  readonly left: number
  readonly right: number
}

interface Row {
  readonly path: Sides
  readonly buttons: Sides[]
  readonly paneRight: number
}

const rowOf = (dialog: Locator): Promise<Row> =>
  dialog.locator('.settings-pane').evaluate((pane) => {
    const [path, ...buttons] = [
      ...pane.querySelectorAll('.path-line > .path, .path-line > button')
    ].map((part) => {
      const { top, bottom, left, right } = part.getBoundingClientRect()
      return { top, bottom, left, right }
    })
    if (!path) throw new Error('the pane shows no path')
    return { path, buttons, paneRight: pane.getBoundingClientRect().right }
  })

function expectOneRow({ path, buttons, paneRight }: Row): void {
  const pathMiddle = (path.top + path.bottom) / 2
  let edge = path.right
  for (const button of buttons) {
    expect(button.top).toBeLessThan(pathMiddle)
    expect(button.bottom).toBeGreaterThan(pathMiddle)
    expect(button.left).toBeGreaterThanOrEqual(edge)
    edge = button.right
  }
  expect(edge).toBeLessThanOrEqual(paneRight)
}

test('Install shares a row with the path, and the pane has no filled button', async ({
  app,
  page
}) => {
  await stubMessageBox(app)
  const dialog = await openSettingsPage(page, 'Terminal')
  const pane = dialog.locator('.settings-pane')
  await expect(pane.locator('.dialog-note').first()).toHaveText(
    'Adds a diffbro command to your terminal.'
  )
  await expect(pane.locator('.path-line > button')).toHaveText(['Install'])
  await expect(pane.locator('.btn-primary, .dialog-actions')).toHaveCount(0)
  expectOneRow(await rowOf(dialog))

  await pane.getByRole('button', { name: 'Install' }).click()
  await expect(pane.locator('.path-line > button')).toHaveText(['Reinstall', 'Remove'])
  expectOneRow(await rowOf(dialog))
})
