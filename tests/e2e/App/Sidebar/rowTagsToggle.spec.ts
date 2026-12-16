import type { Locator, Page } from '@playwright/test'
import {
  docActions,
  enterPasteMode,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openNewSnippet,
  openSettingsPage,
  pickTag,
  saveSettings,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// The tag word on a row can be turned off; the tags themselves still filter and search.

const TOGGLE = 'Show tags on sidebar rows'
const snippetTag = (page: Page): Locator => page.locator('.snippets-section .row .tag-word')
const diffTag = (page: Page): Locator => page.locator('li.diff .tag-word')

async function seedSnippet(
  ...[page, name, tags]: [Page, string, readonly string[]]
): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, 'seeded body')
  for (const tag of tags) {
    await editor.getByPlaceholder('add a tag…').fill(tag)
    await editor.getByPlaceholder('add a tag…').press('Enter')
  }
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

async function seedDiff(...[page, name, tags]: [Page, string, readonly string[]]): Promise<void> {
  const left = page.getByPlaceholder('Paste or type the original text')
  if (!(await left.isVisible().catch(() => false))) {
    // A comparison starts in its own tab: Paste mode is off while a snippet is in front.
    await page.getByRole('button', { name: 'New comparison' }).click()
    await enterPasteMode(page)
  }
  await left.fill(`before ${name}`)
  await page.getByPlaceholder('Paste or type the changed text').fill(`after ${name}`)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  for (const tag of tags) {
    await dialog.getByPlaceholder('add a tag…').fill(tag)
    await dialog.getByPlaceholder('add a tag…').press('Enter')
  }
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
}

async function setRowTags(page: Page, isOn: boolean): Promise<void> {
  await openSettingsPage(page, 'Behaviour')
  const toggle = page.getByText(TOGGLE)
  await expect(toggle).toBeVisible()
  const box = page.locator('.setting-toggle', { hasText: TOGGLE }).locator('input')
  if ((await box.isChecked()) !== isOn) await box.click()
  await expect(box).toBeChecked({ checked: isOn })
  await saveSettings(page)
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeHidden()
}

test('the toggle takes the tag word off both kinds of row, and puts it back', async ({ page }) => {
  test.setTimeout(120_000)
  await seedSnippet(page, 'Rollback runbook', ['ops'])
  await seedDiff(page, 'E2E tagged diff', ['ops'])
  // Starred, so each row sits under Favorites: under its own tag's header a row leaves the tag out.
  const diffRow = page.locator('li.diff', { hasText: 'E2E tagged diff' })
  await diffRow.hover()
  await diffRow.locator('.star').click()
  await showPanel(page, 'snippets')
  const snippetRow = page.locator('.snippets-section .row', { hasText: 'Rollback runbook' }).first()
  await snippetRow.hover()
  await snippetRow.locator('.star').click()

  const expectTagWords = async (isShown: boolean): Promise<void> => {
    await showPanel(page, 'snippets')
    if (isShown) await expect(snippetTag(page).first()).toBeVisible()
    else await expect(snippetTag(page)).toHaveCount(0)
    await showPanel(page, 'diffs')
    if (isShown) await expect(diffTag(page).first()).toBeVisible()
    else await expect(diffTag(page)).toHaveCount(0)
  }
  await expectTagWords(true)

  await setRowTags(page, false)
  await expectTagWords(false)
  await showPanel(page, 'snippets')
  await expect(
    page.locator('.snippets-section .row', { hasText: 'Rollback runbook' }).first()
  ).toBeVisible()

  await setRowTags(page, true)
  await expectTagWords(true)
})

// Hiding the word is not hiding the tag: both ways of reaching one still work.
test('the # scope and the search still filter by tag with the words off', async ({ page }) => {
  test.setTimeout(120_000)
  await seedSnippet(page, 'Rollback runbook', ['ops'])
  await seedSnippet(page, 'Untagged note', [])
  await setRowTags(page, false)

  await pickTag(page, 'ops')
  await expect(
    page.locator('.snippets-section .row', { hasText: 'Rollback runbook' }).first()
  ).toBeVisible()
  await expect(
    page.locator('.snippets-section .row', { hasText: 'Untagged note' }).first()
  ).toHaveCount(0)
  await pickTag(page, 'ops')

  await page.getByPlaceholder('Search snippets').fill('ops')
  await expect(
    page.locator('.snippets-section .row', { hasText: 'Rollback runbook' }).first()
  ).toBeVisible()
  await expect(
    page.locator('.snippets-section .row', { hasText: 'Untagged note' }).first()
  ).toHaveCount(0)
})

test('the choice survives a relaunch', async () => {
  test.setTimeout(120_000)
  const dir = freshProfileDir()
  let app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await seedSnippet(page, 'Rollback runbook', ['ops'])
    await setRowTags(page, false)
  } finally {
    await app.close()
  }

  app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await expect(
      page.locator('.snippets-section .row', { hasText: 'Rollback runbook' }).first()
    ).toBeVisible()
    await expect(snippetTag(page)).toHaveCount(0)
  } finally {
    await app.close()
  }
})
