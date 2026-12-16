import type { Locator } from '@playwright/test'
import {
  docActions,
  editInPlace,
  expect,
  openNewSnippet,
  snippetDoc,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

const boxes = (doc: Locator): Promise<number[][]> =>
  doc.locator('.tag-row .etag, .tag-row .add-pill').evaluateAll((pills) =>
    pills.map((pill) => {
      const rect = pill.getBoundingClientRect()
      return [
        Math.round(rect.x),
        Math.round(rect.y),
        Math.round(rect.width),
        Math.round(rect.height)
      ]
    })
  )

test('entering edit mode moves and resizes no tag', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Steady pills')
  for (const tag of ['alpha', 'beta']) {
    await editor.locator('.taginput').fill(tag)
    await editor.locator('.taginput').press('Enter')
  }
  await typeInEditor(editor, 'body')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()

  const doc = snippetDoc(page)
  const before = await boxes(doc)
  expect(before).toHaveLength(3)
  await editInPlace(page)
  expect(await boxes(doc)).toEqual(before)
})
