import { expect, newSnippetButton, showPanel, test } from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

test('the snippet editor caret is one quiet pixel in the text ink', async ({ page }) => {
  await showPanel(page, 'snippets')
  await newSnippetButton(page).click()
  const doc = page.getByRole('region', { name: 'New snippet' })
  await typeInEditor(doc, 'hello')
  const caret = doc.locator('.monaco-editor .cursor').first()
  await expect(caret).toBeVisible()
  const look = await caret.evaluate((element) => {
    const ink = document.createElement('span')
    ink.style.color = 'var(--text)'
    document.body.append(ink)
    const text = getComputedStyle(ink).color
    ink.remove()
    return {
      width: element.getBoundingClientRect().width,
      color: getComputedStyle(element).backgroundColor,
      text
    }
  })
  expect(look.width).toBe(1)
  expect(look.color).toBe(look.text)
})
