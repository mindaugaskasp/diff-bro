import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  docActions,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openNewSnippet,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// A snippet library that no longer parses may still be recovered by hand, so
// nothing the app does may write over it (#300).
const DAMAGED = '{ "tags": {}, "entries": [ { "id": "s1", "name": "Deploy'

test('a library that does not parse is never written over, and the window says so', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  const library = join(dir, 'snippets.json')
  writeFileSync(library, DAMAGED)
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await openNewSnippet(page)
    const editor = page.getByRole('region', { name: 'New snippet' })
    await editor.getByPlaceholder('Snippet name…').fill('Written over')
    await typeInEditor(editor, 'anything')
    await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()

    await expect(
      page.getByText('Can’t read the snippet library, so this change isn’t saved.')
    ).toBeVisible()
    expect(readFileSync(library, 'utf8')).toBe(DAMAGED)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
