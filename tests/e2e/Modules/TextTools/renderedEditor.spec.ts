import type { Locator, Page } from '@playwright/test'
import {
  docActions,
  editInPlace,
  expect,
  markSecret,
  openNewSnippet,
  snippetDoc,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// jsdom has no editing host, so only a launch proves a person typing into the
// rendered view and the snippet actually changing.

const editorDialog = (page: Page): Locator => page.getByRole('region', { name: 'New snippet' })
const renderedView = (page: Page): Locator => page.locator('.rendered-editor')
const plainButton = (page: Page): Locator =>
  page.getByRole('button', { name: 'Plain', exact: true })
const renderedButton = (page: Page): Locator =>
  page.getByRole('button', { name: 'Rendered', exact: true })

interface Draft {
  readonly name: string
  readonly language: string
  readonly body: string
}

async function startSnippet(page: Page, { name, language, body }: Draft): Promise<Locator> {
  await openNewSnippet(page)
  const editor = editorDialog(page)
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await editor
    .locator('.editor-status')
    .getByRole('combobox', { name: 'Syntax' })
    .selectOption(language)
  await plainButton(page).click()
  await typeInEditor(editor, body)
  return editor
}

// What the Plain (Monaco) view holds — the snippet's actual markup.
const sourceText = (page: Page): Promise<string> =>
  page.locator('.editor .view-lines').evaluate((lines) =>
    [...lines.querySelectorAll('.view-line')]
      .map((line) => line.textContent.replace(/ /g, ' '))
      .join('\n')
      .trimEnd()
  )

async function readSource(page: Page): Promise<string> {
  await plainButton(page).click()
  await expect(page.locator('.monaco-editor')).toBeVisible()
  return sourceText(page)
}

test('picking Jira on an unsaved snippet shows the rendered editor at once', async ({ page }) => {
  await openNewSnippet(page)
  const editor = editorDialog(page)
  await editor.getByPlaceholder('Snippet name…').fill('Release notes')
  await editor
    .locator('.editor-status')
    .getByRole('combobox', { name: 'Syntax' })
    .selectOption('jira')
  await expect(renderedView(page)).toBeVisible()
  await expect(renderedView(page)).toHaveAttribute('contenteditable', 'true')
})

test('the rendered Markdown view takes a caret and writes back to the source', async ({ page }) => {
  await startSnippet(page, { name: 'WYSIWYG MD', language: 'markdown', body: '# Title' })
  await renderedButton(page).click()

  const heading = renderedView(page).locator('h1')
  await expect(heading).toHaveText('Title')

  await heading.click()
  await page.keyboard.press('End')
  await page.keyboard.type(' extended')
  await expect(heading).toHaveText('Title extended')

  expect(await readSource(page)).toBe('# Title extended')
})

test('the rendered Jira view is editable too', async ({ page }) => {
  await startSnippet(page, { name: 'WYSIWYG Jira', language: 'jira', body: 'h1. Heading' })
  await renderedButton(page).click()

  const heading = renderedView(page).locator('h1')
  await expect(heading).toHaveText('Heading')
  await heading.click()
  await page.keyboard.press('End')
  await page.keyboard.type(' more')

  expect(await readSource(page)).toBe('h1. Heading more')
})

test('a task checkbox is tickable and writes [x] back', async ({ page }) => {
  await startSnippet(page, {
    name: 'WYSIWYG Tasks',
    language: 'markdown',
    body: '- [ ] ship it'
  })
  await renderedButton(page).click()

  const box = renderedView(page).locator('input[type=checkbox]')
  await expect(box).toBeEnabled()
  await expect(box).not.toBeChecked()
  await box.check()

  expect(await readSource(page)).toBe('- [x] ship it')
})

test('the format toolbar works in the rendered view', async ({ page }) => {
  await startSnippet(page, { name: 'WYSIWYG Bold', language: 'markdown', body: 'make me bold' })
  await renderedButton(page).click()

  const paragraph = renderedView(page).locator('p')
  await paragraph.evaluate((shown) => {
    // v-for leaves empty text nodes, so the word is found, not assumed.
    const walker = document.createTreeWalker(shown, NodeFilter.SHOW_TEXT)
    const texts: Node[] = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node)
    const holder = texts.find((text) => (text.nodeValue ?? '').includes('bold'))
    const selection = window.getSelection()
    if (!holder || !selection) throw new Error('no "bold" text to select')
    const start = (holder.nodeValue ?? '').indexOf('bold')
    const range = document.createRange()
    range.setStart(holder, start)
    range.setEnd(holder, start + 4)
    selection.removeAllRanges()
    selection.addRange(range)
  })
  await snippetDoc(page).getByRole('button', { name: /^Bold/ }).click()

  await expect(paragraph.locator('strong')).toHaveText('bold')
  expect(await readSource(page)).toBe('make me **bold**')
})

test('an edit in the rendered view survives a save and reopen', async ({ page }) => {
  await startSnippet(page, {
    name: 'WYSIWYG Persist',
    language: 'markdown',
    body: '# Kept'
  })
  await renderedButton(page).click()
  await renderedView(page).locator('h1').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' across')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()

  const row = page.locator('.snippets-section .row', { hasText: 'WYSIWYG Persist' }).first()
  await expect(row).toBeVisible()
  await row.locator('.entry').click()
  const reopened = snippetDoc(page)
  await expect(reopened.locator('.jira-rendered h1')).toHaveText('Kept across')
})

test('a secret snippet shows no plaintext in the rendered view while masked', async ({ page }) => {
  await startSnippet(page, {
    name: 'WYSIWYG Secret',
    language: 'markdown',
    body: '# classified'
  })
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await markSecret(page, 'WYSIWYG Secret')

  const row = page.locator('.snippets-section .row', { hasText: 'WYSIWYG Secret' }).first()
  await row.locator('.entry').click()
  const reopened = snippetDoc(page)
  await expect(reopened.locator('.secret-mask')).toBeVisible()
  await expect(reopened.locator('.rendered-editor')).toHaveCount(0)
  expect(await reopened.textContent()).not.toContain('classified')
})

// The view is a reader until Edit is pressed, exactly as Monaco is.
test('the rendered view of a saved snippet is not editable until Edit', async ({ page }) => {
  await startSnippet(page, {
    name: 'WYSIWYG ReadOnly',
    language: 'markdown',
    body: '# Locked'
  })
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()

  const row = page.locator('.snippets-section .row', { hasText: 'WYSIWYG ReadOnly' }).first()
  await expect(row).toBeVisible()
  await row.locator('.entry').click()
  const reopened = snippetDoc(page)
  await expect(reopened.locator('.jira-rendered')).toBeVisible()
  await expect(reopened.locator('.rendered-editor')).toHaveCount(0)

  await editInPlace(page)
  await expect(reopened.locator('.rendered-editor')).toBeVisible()
})

async function typeIntoNewJira(page: Page, text: string): Promise<void> {
  await openNewSnippet(page)
  await editorDialog(page)
    .locator('.editor-status')
    .getByRole('combobox', { name: 'Syntax' })
    .selectOption('jira')
  await renderedView(page).click()
  await page.keyboard.type(text)
}

test('text typed into a new Jira snippet survives the switch to Plain', async ({ page }) => {
  await typeIntoNewJira(page, 'keep me')
  expect(await readSource(page)).toBe('keep me')
})

test('Bullet list turns the line typed into a new Jira snippet into a bullet', async ({ page }) => {
  await typeIntoNewJira(page, 'abc')
  await snippetDoc(page)
    .getByRole('button', { name: /^Bullet list/ })
    .click()
  await expect(renderedView(page).locator('li')).toHaveText('abc')
  await page.keyboard.type('d')
  await expect(renderedView(page).locator('li')).toHaveText('abcd')
  expect(await readSource(page)).toBe('* abcd')
})

test('a rendered document is a sheet with a reading measure, and the canvas round it scrolls', async ({
  page
}) => {
  await page.setViewportSize({ width: 1500, height: 700 })
  const body = Array.from({ length: 60 }, (_unused, line) => `Paragraph ${String(line)}.\n`).join(
    '\n'
  )
  await startSnippet(page, { name: 'Long read', language: 'markdown', body: `# Title\n\n${body}` })
  await renderedButton(page).click()
  const sheet = renderedView(page)
  await expect(sheet).toBeVisible()
  const shape = await sheet.evaluate((shown) => {
    const canvas = shown.parentElement
    if (canvas === null) throw new Error('the sheet has no canvas')
    const [sheetBox, canvasBox] = [shown.getBoundingClientRect(), canvas.getBoundingClientRect()]
    return {
      width: sheetBox.width,
      offCentre: Math.abs(
        sheetBox.left + sheetBox.width / 2 - (canvasBox.left + canvas.clientWidth / 2)
      ),
      sheetScrolls: shown.scrollHeight > shown.clientHeight + 1,
      canvasScrolls: canvas.scrollHeight > canvas.clientHeight,
      bodySize: getComputedStyle(shown).fontSize,
      titleSize: getComputedStyle(shown.querySelector('h1') ?? shown).fontSize
    }
  })
  expect(shape.width).toBeLessThanOrEqual(800)
  expect(shape.width).toBeGreaterThan(600)
  expect(shape.offCentre).toBeLessThan(1)
  expect(shape).toMatchObject({
    sheetScrolls: false,
    canvasScrolls: true,
    bodySize: '15px',
    titleSize: '28px'
  })
})

test('Column takes the sheet away and keeps the measure, and Page puts it back', async ({
  page
}) => {
  await startSnippet(page, { name: 'Notes', language: 'markdown', body: '# Title\n\nBody.' })
  await renderedButton(page).click()
  const sheet = renderedView(page)
  const look = (): Promise<{ width: number; hasSheet: boolean }> =>
    sheet.evaluate((shown) => ({
      width: shown.getBoundingClientRect().width,
      hasSheet: getComputedStyle(shown).boxShadow !== 'none'
    }))
  const asPage = await look()
  expect(asPage.hasSheet).toBe(true)
  await page.getByRole('group', { name: 'Layout' }).getByRole('button', { name: 'Column' }).click()
  expect(await look()).toEqual({ width: asPage.width, hasSheet: false })
  await plainButton(page).click()
  await expect(page.getByRole('group', { name: 'Layout' })).toHaveCount(0)
  await renderedButton(page).click()
  expect((await look()).hasSheet).toBe(false)
  await page.getByRole('group', { name: 'Layout' }).getByRole('button', { name: 'Page' }).click()
  expect(await look()).toEqual(asPage)
})
