import type { Locator } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  enterPasteMode,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  showPanel,
  test
} from '../../Support/fixtures.ts'

async function centreOf(box: Locator): Promise<{ x: number; y: number }> {
  const bounds = await box.boundingBox()
  if (bounds === null) throw new Error('the drag end is off screen')
  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
}

// A vault-backed tab has nothing to switch the input mode of, and the click would
// replace what the reader opened.
test('a saved diff does not offer the paste/file mode toggle', async ({ page }) => {
  const paste = page.getByRole('button', { name: 'Paste mode' })
  await expect(paste).toBeVisible()

  await paste.click()
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  const toggle = page.getByRole('button', { name: /^(Paste mode|File mode)$/ })
  await expect(toggle).toBeVisible()

  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill('E2E mode toggle')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: 'E2E mode toggle' })).toBeVisible()

  await expect(toggle).toHaveCount(0)
})

// The snapshot is sealed in main with a key behind safeStorage and must decrypt after a relaunch.
test('a saved diff persists across a relaunch and reopens', async () => {
  const profileDir = freshProfileDir()
  const diffName = 'E2E round-trip diff'
  try {
    let app = await launchApp(profileDir)
    let page = await firstReadyPage(app)

    await enterPasteMode(page)
    await page.getByPlaceholder('Paste or type the original text').fill('one\ntwo')
    await page.getByPlaceholder('Paste or type the changed text').fill('one\nZULU')
    await page.getByRole('button', { name: 'Compare', exact: true }).click()

    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Save diff' })
    await dialog.getByLabel('Name', { exact: true }).fill(diffName)
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()

    await expect(page.getByText(/^Saved —/)).toBeVisible()
    // The name is on the sidebar row and on the tab it was saved from.
    await expect(page.locator('li.diff', { hasText: diffName })).toBeVisible()
    await expect(page.locator('.diff-tabs .tab', { hasText: diffName })).toBeVisible()
    await app.close()

    app = await launchApp(profileDir)
    page = await firstReadyPage(app)
    const row = page.locator('li.diff', { hasText: diffName })
    await expect(row).toBeVisible()

    // ZULU exists only on the right side.
    await row.click()
    await expect(page.getByText('ZULU').first()).toBeVisible()
    await app.close()
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
  }
})

// Saved diffs and External diffs once rendered an empty box, so a search that matched nothing looked broken.
test('a filter that matches nothing says so in each panel', async () => {
  const dir = freshProfileDir()
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await enterPasteMode(page)
    await page.getByPlaceholder('Paste or type the original text').fill('alpha')
    await page.getByPlaceholder('Paste or type the changed text').fill('beta')
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const save = page.getByRole('dialog', { name: 'Save diff' })
    await save.getByLabel('Name', { exact: true }).fill('Findable diff')
    await save.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('li.diff', { hasText: 'Findable diff' })).toBeVisible()

    await page.getByPlaceholder('Search diffs').fill('zzz-no-such-thing')

    const saved = page.locator('.sidebar-section[data-section="saved"]')
    await expect(saved.locator('li.diff')).toHaveCount(0)
    await expect(saved.locator('.no-matches')).toContainText('No matches')
    // The query is the sidebar's, so the next panel answers it too.
    await showPanel(page, 'snippets')
    await expect(page.locator('.snippets-section .no-matches')).toBeVisible()
    await page.locator('.no-matches').getByRole('button', { name: 'Clear search' }).click()
    await expect(page.getByPlaceholder('Search snippets, or # for a tag')).toHaveValue('')
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

// Retention is a local choice, capped at a week; the sealed-share ceiling is a separate one.
test('a diff can be kept for as long as a week', async () => {
  const dir = freshProfileDir()
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await enterPasteMode(page)
    await page.getByPlaceholder('Paste or type the original text').fill('alpha')
    await page.getByPlaceholder('Paste or type the changed text').fill('beta')
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()

    const save = page.getByRole('dialog', { name: 'Save diff' })
    const expiry = save.getByLabel('Expires after')
    await expect(expiry.locator('option')).toHaveText([
      '1 hour',
      '8 hours',
      '24 hours',
      '2 days',
      '3 days',
      '1 week'
    ])
    await save.getByLabel('Name', { exact: true }).fill('Long lived')
    await expiry.selectOption({ label: '1 week' })
    await expect(save.getByText(/a week is the longest/)).toBeVisible()
    await save.getByRole('button', { name: 'Save', exact: true }).click()

    await expect(page.locator('li.diff', { hasText: 'Long lived' })).toBeVisible()
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a saved diff row can be dragged into the comparison column', async ({ page }) => {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('alpha')
  await page.getByPlaceholder('Paste or type the changed text').fill('beta')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill('Draggable diff')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()

  const row = page.locator('li.diff', { hasText: 'Draggable diff' })
  await expect(row).toBeVisible()
  await expect(row).toHaveAttribute('draggable', 'true')
  expect(await row.evaluate((element) => getComputedStyle(element).cursor)).toBe('grab')

  // Move off it, so the drop has something to prove.
  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: /new|\+/i })
    .first()
    .click()
  await expect(page.locator('.tab[data-active="true"]', { hasText: 'Draggable diff' })).toHaveCount(
    0
  )

  const from = await centreOf(row)
  const into = await centreOf(page.locator('.pane'))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(into.x, into.y, { steps: 10 })
  await page.mouse.up()

  await expect(
    page.locator('.tab[data-active="true"]', { hasText: 'Draggable diff' })
  ).toBeVisible()
})
