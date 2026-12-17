import type { Locator } from '@playwright/test'
import { rmSync } from 'node:fs'
import { expect, stubMessageBox, stubOpenDialog, test } from '../../Support/fixtures.ts'
import {
  fakeProgram,
  languageRow as row,
  openLanguages,
  programField
} from '../../Support/runnerPrograms.ts'

test.skip(process.platform === 'win32', 'the fake interpreter is a shell script')

const PARTS = '.lang-field, .lang-browse, .lang-limit'

const placeOf = (control: Locator): Promise<number[]> =>
  control.evaluate((shown) => {
    const { left, top } = shown.getBoundingClientRect()
    return [Math.round(left), Math.round(top)]
  })

test('a language shows its path, Browse… and limit only once it is on', async ({ app, page }) => {
  const program = fakeProgram('Python 3.12.1')
  try {
    await stubMessageBox(app, 1)
    await stubOpenDialog(app, program.file)
    const dialog = await openLanguages(page)
    const python = row(dialog, 'Python')
    const offHeight = (await python.boundingBox())?.height ?? 0
    await expect(programField(python)).toHaveCount(0)
    await expect(python.locator(PARTS)).toHaveCount(0)

    await python.getByRole('checkbox').check()
    await expect(programField(python)).toBeVisible()
    await expect(programField(python)).not.toHaveValue('')
    await expect(python.getByRole('button', { name: 'Browse…' })).toBeVisible()
    await expect(python.getByRole('spinbutton', { name: /Stop after/ })).toBeVisible()
    expect((await python.boundingBox())?.height ?? 0).toBeGreaterThan(offHeight)
    await expect(row(dialog, 'PHP').locator(PARTS)).toHaveCount(0)

    await python.getByRole('checkbox').uncheck()
    await expect(python.locator(PARTS)).toHaveCount(0)
  } finally {
    rmSync(program.dir, { recursive: true, force: true })
  }
})

test('the switch does not move when its language turns on', async ({ app, page }) => {
  const program = fakeProgram('Python 3.12.1')
  try {
    await stubMessageBox(app, 1)
    await stubOpenDialog(app, program.file)
    const dialog = await openLanguages(page)
    const box = row(dialog, 'Python').getByRole('checkbox')
    const before = await placeOf(box)
    await box.check()
    await expect(programField(row(dialog, 'Python'))).toBeVisible()
    expect(await placeOf(box)).toEqual(before)
  } finally {
    rmSync(program.dir, { recursive: true, force: true })
  }
})
