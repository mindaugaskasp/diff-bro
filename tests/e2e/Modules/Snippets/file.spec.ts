import type { Locator, Page } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  docActions,
  expect,
  markSecret,
  openMenu,
  openNewSnippet,
  showPanel,
  stubOpenDialog,
  stubSaveDialog,
  test
} from '../../Support/fixtures.ts'
import { fileText } from '../../Support/fileText.ts'
import { typeInEditor } from '../../Support/monaco.ts'

const more = (page: Page): Locator =>
  docActions(page).getByRole('button', { name: 'More snippet actions' })

interface NewSnippet {
  readonly name: string
  readonly body: string
  readonly isSecret?: boolean
}

async function newSnippet(
  page: Page,
  { name, body, isSecret = false }: NewSnippet
): Promise<Locator> {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(doc, body)
  await expect(doc.locator('.view-lines')).toContainText(body)
  if (isSecret) {
    await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
    await markSecret(page, name)
  }
  return doc
}

const defaultPathOf = (options: unknown): unknown =>
  typeof options === 'object' && options !== null ? Reflect.get(options, 'defaultPath') : undefined

test('Save as file writes what the tab shows to the path the user picks', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-save-as-'))
  const out = join(dir, 'picked.txt')
  try {
    await newSnippet(page, { name: 'Release notes', body: 'unsaved but on screen' })
    await app.evaluate(({ dialog }, picked) => {
      Object.assign(dialog, {
        showSaveDialog: async (_window: unknown, options: unknown) => {
          Reflect.set(globalThis, '__saveOpts', options)
          return Promise.resolve({ canceled: false, filePath: picked })
        }
      })
    }, out)
    await more(page).click()
    await page.getByRole('menuitem', { name: /Export as file/ }).click()

    await expect.poll(() => fileText(out)).toBe('unsaved but on screen')
    const options = await app.evaluate((): unknown => Reflect.get(globalThis, '__saveOpts'))
    expect(defaultPathOf(options)).toBe('Release-notes.txt')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the File menu saves the snippet in front as a file too', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-save-as-'))
  const out = join(dir, 'menu.txt')
  try {
    await newSnippet(page, { name: 'From the menu', body: 'menu body' })
    await stubSaveDialog(app, out)
    await openMenu(page, 'File', 'Export', 'Snippet as File')
    await expect.poll(() => fileText(out)).toBe('menu body')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a secret snippet cannot be saved or copied as a file', async ({ page }) => {
  await newSnippet(page, { name: 'Token', body: 'sk-live-xxxx', isSecret: true })
  await more(page).click()
  await expect(page.getByRole('menuitem', { name: /Export as file/ })).toBeDisabled()
})

function textFile(name: string, body: string): { dir: string; path: string } {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-open-as-'))
  const path = join(dir, name)
  writeFileSync(path, body)
  return { dir, path }
}

test('File ▸ Open File as Snippet… opens the file as an unsaved snippet tab', async ({
  app,
  page
}) => {
  const { dir, path } = textFile('notes.md', '# heading')
  try {
    await stubOpenDialog(app, path)
    await openMenu(page, 'File', 'Open File as Snippet…')
    const doc = page.getByRole('region', { name: 'New snippet' })
    await expect(doc.getByPlaceholder('Snippet name…')).toHaveValue('notes.md')
    await expect(doc.locator('.rendered-editor h1')).toHaveText('heading')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the Snippets panel opens a file as a snippet from its ⋯ menu', async ({ app, page }) => {
  const { dir, path } = textFile('query.sql', 'SELECT 1')
  try {
    await stubOpenDialog(app, path)
    await showPanel(page, 'snippets')
    await page.getByRole('button', { name: 'Snippet library actions' }).click()
    await page.getByRole('menuitem', { name: /Open a text file as a snippet/ }).click()
    await expect(
      page.getByRole('region', { name: 'New snippet' }).getByPlaceholder('Snippet name…')
    ).toHaveValue('query.sql')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
