import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { clickAppMenuItem, expect, openSide, test } from '../../Support/fixtures.ts'

const CHANGED_LINES = [1, 100, 190]
const LINE_COUNT = 200

const linesWith = (changed: readonly number[]): string =>
  Array.from({ length: LINE_COUNT }, (_unused, index) =>
    changed.includes(index + 1) ? `changed ${String(index + 1)}` : `line ${String(index + 1)}`
  ).join('\n')

async function openPair(
  ...[app, page, dir, changed]: [ElectronApplication, Page, string, readonly number[]]
): Promise<void> {
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'before.txt'), linesWith([]))
  writeFileSync(join(dir, 'after.txt'), linesWith(changed))
  await openSide(app, page, 'left', join(dir, 'before.txt'))
  await openSide(app, page, 'right', join(dir, 'after.txt'))
  await expect(page.locator('.diff-container')).toBeVisible()
}

const place = (page: Page): Locator => page.locator('.status-band .change-place')
const arrow = (page: Page, name: string): Locator =>
  page.locator('.status-band').getByRole('button', { name })

const lineNumber = (page: Page, pane: 'original' | 'modified', line: number): Locator =>
  page
    .locator(`.diff-container .editor.${pane} .line-numbers`)
    .filter({ hasText: new RegExp(`^${String(line)}$`) })

test('the arrows step through the changes, wrap, and bring each into view in both panes', async ({
  app,
  page,
  profileDir
}) => {
  await openPair(app, page, join(profileDir, 'pair'), CHANGED_LINES)
  await expect(place(page)).toHaveText('Change 1 of 3')
  await expect(lineNumber(page, 'modified', 100)).toHaveCount(0)

  await arrow(page, 'Next change (F7)').click()
  await expect(place(page)).toHaveText('Change 2 of 3')
  await expect(lineNumber(page, 'modified', 100)).toBeVisible()
  await expect(lineNumber(page, 'original', 100)).toBeVisible()

  await arrow(page, 'Next change (F7)').click()
  await expect(place(page)).toHaveText('Change 3 of 3')
  await expect(lineNumber(page, 'modified', 190)).toBeVisible()

  await arrow(page, 'Next change (F7)').click()
  await expect(place(page)).toHaveText('Change 1 of 3')
  await expect(lineNumber(page, 'modified', 1)).toBeVisible()

  await arrow(page, 'Previous change (Shift+F7)').click()
  await expect(place(page)).toHaveText('Change 3 of 3')
  await arrow(page, 'Previous change (Shift+F7)').click()
  await expect(place(page)).toHaveText('Change 2 of 3')
})

test('Next Change and Previous Change in the Edit menu step the same way, in inline view too', async ({
  app,
  page,
  profileDir
}) => {
  await openPair(app, page, join(profileDir, 'pair'), CHANGED_LINES)
  await expect(place(page)).toHaveText('Change 1 of 3')

  await clickAppMenuItem(app, 'Next Change')
  await expect(place(page)).toHaveText('Change 2 of 3')
  await clickAppMenuItem(app, 'Previous Change')
  await clickAppMenuItem(app, 'Previous Change')
  await expect(place(page)).toHaveText('Change 3 of 3')

  await clickAppMenuItem(app, 'Split View')
  await clickAppMenuItem(app, 'Next Change')
  await expect(place(page)).toHaveText('Change 1 of 3')
  await clickAppMenuItem(app, 'Next Change')
  await expect(place(page)).toHaveText('Change 2 of 3')
  await expect(lineNumber(page, 'modified', 100)).toBeVisible()
})

test('the Edit menu binds the two to F7 and Shift+F7', async ({ app }) => {
  const accelerators = await app.evaluate(({ Menu }) => {
    const edit = Menu.getApplicationMenu()?.items.find((menu) => menu.label === 'Edit')
    const rows = edit?.submenu?.items ?? []
    return ['Next Change', 'Previous Change'].map(
      (label) => rows.find((row) => row.label === label)?.accelerator
    )
  })
  expect(accelerators).toEqual(['F7', 'Shift+F7'])
})

test('a comparison with no changes shows no arrows', async ({ app, page, profileDir }) => {
  await openPair(app, page, join(profileDir, 'pair'), [])
  await expect(page.locator('.identical-row')).toBeVisible()
  await expect(page.locator('.change-steps')).toHaveCount(0)
})

test('the arrows are the size of a chip, and the position sits at the right end of the band', async ({
  app,
  page,
  profileDir
}) => {
  await openPair(app, page, join(profileDir, 'pair'), CHANGED_LINES)
  const box = await arrow(page, 'Next change (F7)').boundingBox()
  const band = await page.locator('.status-band').boundingBox()
  if (box === null || band === null) throw new Error('the status band is not on screen')
  expect(box.height).toBe(20)
  expect(band.x + band.width - (box.x + box.width)).toBeLessThan(16)
})
