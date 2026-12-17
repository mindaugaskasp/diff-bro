import { chmodSync, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  docActions,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openNewSnippet,
  stubSaveDialog,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// A folder the person cannot write to raised "Diff Bro hit an unexpected error … report it".
test('exporting into a folder that cannot be written says so, and writes nothing', async () => {
  const dir = freshProfileDir()
  const locked = mkdtempSync(join(tmpdir(), 'diffbro-locked-'))
  chmodSync(locked, 0o555)
  const out = join(locked, 'notes.txt')
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await openNewSnippet(page)
    const doc = page.getByRole('region', { name: 'New snippet' })
    await doc.getByPlaceholder('Snippet name…').fill('Notes')
    await typeInEditor(doc, 'kept on screen')
    await stubSaveDialog(app, out)
    await docActions(page).getByRole('button', { name: 'More snippet actions' }).click()
    await page.getByRole('menuitem', { name: /Export as File/ }).click()
    await expect(
      page.getByText('Couldn’t write the file there. Choose a folder you can save to.')
    ).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Something went wrong' })).toHaveCount(0)
    expect(existsSync(out)).toBe(false)
  } finally {
    await app.close()
    chmodSync(locked, 0o755)
    rmSync(locked, { recursive: true, force: true })
    rmSync(dir, { recursive: true, force: true })
  }
})
