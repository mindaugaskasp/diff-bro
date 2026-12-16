import type { Locator, Page } from '@playwright/test'
import {
  docActions,
  expect,
  openNewSnippet,
  openSettingsPage,
  saveSettings,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// #121: tags are paths, and the Snippets list is sections by tag, nested three deep.
async function snippetWith(
  ...[page, name, tags]: [Page, string, readonly string[]]
): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, 'body')
  for (const tag of tags) {
    await editor.getByPlaceholder('add a tag…').fill(tag)
    await editor.getByPlaceholder('add a tag…').press('Enter')
  }
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

const section = (page: Page, path: string): Locator =>
  page.locator(`.snippets-section .ts-head[data-path="${path}"]`)
const rowsUnder = (page: Page, path: string): Locator =>
  page.locator(`.snippets-section .ts-head[data-path="${path}"] + .ts-rows > .row`)

async function setNesting(page: Page, isOn: boolean): Promise<void> {
  const dialog = await openSettingsPage(page, 'Behaviour')
  await dialog
    .getByRole('checkbox', { name: 'List an item with several tags once, nested by its tags' })
    .setChecked(isOn)
  await saveSettings(page)
}

test.beforeEach(async ({ page }) => {
  await snippetWith(page, 'Restart api', ['ops/k8s/prod'])
  await snippetWith(page, 'Tail pod logs', ['ops/k8s'])
  await snippetWith(page, 'Postgres vacuum', ['data/prod', 'ops/k8s/prod'])
  await showPanel(page, 'snippets')
})

test('tag paths become nested sections, and a parent counts what is inside it', async ({
  page
}) => {
  test.setTimeout(120_000)
  await setNesting(page, false)
  await expect(section(page, 'ops/k8s').locator('.ts-count')).toHaveText('3')
  await expect(section(page, 'ops/k8s/prod').locator('.ts-count')).toHaveText('2')
  await expect(section(page, 'data/prod').locator('.ts-count')).toHaveText('1')
  await expect(rowsUnder(page, 'ops/k8s/prod').filter({ hasText: 'Postgres vacuum' })).toHaveCount(
    1
  )
  await expect(rowsUnder(page, 'data/prod').filter({ hasText: 'Postgres vacuum' })).toHaveCount(1)
})

test('a fourth level is refused, with the deepest the path can go', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('add a tag…').fill('ops/k8s/prod/eu')
  await editor.getByPlaceholder('add a tag…').press('Enter')
  await expect(editor.getByRole('alert')).toContainText('"ops/k8s/prod" is the deepest')
  await expect(editor.getByPlaceholder('add a tag…')).toHaveValue('ops/k8s/prod/eu')
})

test('# scopes the list to one branch, and the chip takes it off', async ({ page }) => {
  const box = page.locator('.usb-top input[type="search"]')
  await page.getByRole('button', { name: 'Search inside a tag' }).click()
  await expect(box).toHaveValue('#')
  await page.keyboard.type('data')
  // Choosing a scope is not a text search: the list stays while # is open.
  await expect(page.locator('.snippets-section .row')).not.toHaveCount(0)
  await page.locator('.scope-list li', { hasText: /^data\/prod$/ }).click()

  const chip = page.locator('.usb-top .scope-chip')
  await expect(chip).toContainText('data/prod')
  await expect(page.locator('.snippets-section .row')).toHaveCount(1)
  await expect(section(page, 'ops/k8s')).toHaveCount(0)

  await chip.getByRole('button').click()
  await expect(section(page, 'ops/k8s')).toBeVisible()
})

test('clicking the empty search lists the tags; typing narrows them and the rows', async ({
  page
}) => {
  const box = page.locator('.usb-top input[type="search"]')
  await box.click()
  const scopes = page.locator('.scope-list')
  await expect(scopes).toBeVisible()
  await expect(scopes.locator('li', { hasText: /^data$/ })).toBeVisible()

  await page.keyboard.type('restart')
  await expect(page.locator('.snippets-section .row')).toHaveCount(1)
  await expect(scopes).toHaveCount(0)
  await box.fill('dat')
  await expect(scopes.locator('li')).toHaveText(['data', 'data/prod'])

  await page.keyboard.press('Escape')
  await expect(scopes).toHaveCount(0)
  await expect(box).toHaveValue('dat')
})

test('by default an item with several tags is listed once, under them nested', async ({ page }) => {
  test.setTimeout(120_000)
  const vacuum = page.locator('.snippets-section .row', { hasText: 'Postgres vacuum' })
  await expect(vacuum).toHaveCount(1)
  await expect(rowsUnder(page, 'data/prod/ops/k8s/prod')).toHaveText(/Postgres vacuum/)

  await setNesting(page, false)
  await expect(vacuum).toHaveCount(2)
})

test('a closed section stays closed after a reload', async ({ page }) => {
  const vacuumed = section(page, 'data/prod/ops/k8s/prod')
  await vacuumed.click()
  await expect(vacuumed).toHaveAttribute('aria-expanded', 'false')
  await page.reload()
  await showPanel(page, 'snippets')
  await expect(vacuumed).toHaveAttribute('aria-expanded', 'false')
  await expect(section(page, 'ops/k8s')).toHaveAttribute('aria-expanded', 'true')
})

test('a tag with no rows of its own and one tag inside folds into one header', async ({ page }) => {
  test.setTimeout(120_000)
  await setNesting(page, false)
  await expect(section(page, 'ops')).toHaveCount(0)
  await expect(section(page, 'ops/k8s').locator('.ts-label')).toHaveText('ops / k8s')
  await expect(section(page, 'ops/k8s/prod').locator('.ts-label')).toHaveText('prod')
  await expect(section(page, 'data/prod').locator('.ts-label')).toHaveText('data / prod')
})
