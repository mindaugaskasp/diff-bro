import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { changePlace, countedChanges, expectInside } from '../../Support/changeSteps.ts'
import { clickAppMenuItem, expect, openSide, setViewOption, test } from '../../Support/fixtures.ts'

const KEY_COUNT = 400
const CHANGED_KEYS = [3, 200, 390]

const documentWith = (changed: readonly number[]): string =>
  JSON.stringify(
    Object.fromEntries(
      Array.from({ length: KEY_COUNT }, (_unused, index) => [
        `key${String(index).padStart(3, '0')}`,
        changed.includes(index) ? `changed ${String(index)}` : index
      ])
    ),
    null,
    2
  )

async function openStructure(
  ...[app, page, dir, changed]: [ElectronApplication, Page, string, readonly number[]]
): Promise<void> {
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'before.json'), documentWith([]))
  writeFileSync(join(dir, 'after.json'), documentWith(changed))
  await openSide(app, page, 'left', join(dir, 'before.json'))
  await openSide(app, page, 'right', join(dir, 'after.json'))
  await setViewOption(page, 'Structure')
  await expect(page.locator('.structure-diff')).toBeVisible()
}

const rows = (page: Page): Locator => page.locator('.sd-rows')
const currentKey = (page: Page): Locator => page.locator('.sd-row.current .sd-key')

test('the structure view counts its changes in the band and steps through them, coming round', async ({
  app,
  page,
  profileDir
}) => {
  await openStructure(app, page, join(profileDir, 'pair'), CHANGED_KEYS)
  await expect(changePlace(page)).toHaveText('Change 1 of 3')
  expect(await countedChanges(page)).toBe(3)
  await expect(currentKey(page)).toHaveText('key003')

  await clickAppMenuItem(app, 'Next Change')
  await expect(changePlace(page)).toHaveText('Change 2 of 3')
  await expect(currentKey(page)).toHaveText('key200')
  await clickAppMenuItem(app, 'Next Change')
  await expect(currentKey(page)).toHaveText('key390')
  await clickAppMenuItem(app, 'Next Change')
  await expect(changePlace(page)).toHaveText('Change 1 of 3')
  await expect(currentKey(page)).toHaveText('key003')

  await clickAppMenuItem(app, 'Previous Change')
  await expect(changePlace(page)).toHaveText('Change 3 of 3')
  await expect(currentKey(page)).toHaveText('key390')
})

test('with the unchanged keys shown, each step scrolls its row into sight and keeps its place', async ({
  app,
  page,
  profileDir
}) => {
  await openStructure(app, page, join(profileDir, 'pair'), CHANGED_KEYS)
  await clickAppMenuItem(app, 'Next Change')
  await page.locator('.status-band').getByLabel('Show unchanged').check()
  await expect(changePlace(page)).toHaveText('Change 2 of 3')
  await expect(currentKey(page)).toHaveText('key200')

  await page.locator('.status-band').getByRole('button', { name: 'Next change (F7)' }).click()
  await expect(currentKey(page)).toHaveText('key390')
  await expectInside(page.locator('.sd-row.current'), rows(page))
  await clickAppMenuItem(app, 'Next Change')
  await expect(currentKey(page)).toHaveText('key003')
  await expectInside(page.locator('.sd-row.current'), rows(page))
  await page
    .locator('.status-band')
    .getByRole('button', { name: 'Previous change (Shift+F7)' })
    .click()
  await expect(currentKey(page)).toHaveText('key390')
  await expectInside(page.locator('.sd-row.current'), rows(page))
})

test('documents holding the same data show no arrows', async ({ app, page, profileDir }) => {
  await openStructure(app, page, join(profileDir, 'pair'), [])
  await expect(page.getByText(/the same data/)).toBeVisible()
  await expect(page.locator('.change-steps')).toHaveCount(0)
})
