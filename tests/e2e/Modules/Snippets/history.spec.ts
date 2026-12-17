import type { Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  docActions,
  editInPlace,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  markSecret,
  openNewSnippet,
  showPanel,
  snippetDoc,
  snippetMoreMenu,
  test
} from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'
import { focusEditor } from '../../Support/monaco.ts'
import { boxOf } from '../../Support/boxOf.ts'

// Versions are real encrypted boxes over the vault IPC and the diff is Monaco: jsdom has neither.

async function createSnippet(
  ...[page, name, body, { isSecret = false } = {}]: [
    Page,
    string,
    string,
    { readonly isSecret?: boolean }?
  ]
): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await focusEditor(editor)
  await page.keyboard.type(body)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
  if (isSecret) await markSecret(page, name)
}

async function editSnippet(page: Page, name: string, body: string): Promise<void> {
  await page.locator('.snippets-section .row', { hasText: name }).first().click()
  const view = snippetDoc(page)
  // A secret opens masked, and a masked one is not edited: reveal first.
  const show = docActions(page).getByRole('button', { name: 'Show', exact: true })
  if (await show.isVisible().catch(() => false)) await show.click()
  await editInPlace(page)
  await focusEditor(view)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type(body)
  // The 5 s autosave can land first and leave Save disabled; Escape then returns to viewing.
  const save = docActions(page).getByRole('button', { name: 'Save', exact: true })
  const viewing = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(async () => {
    if (!(await viewing.isVisible())) {
      const isSaved = await save.click({ timeout: 2000 }).then(
        () => true,
        () => false
      )
      if (!isSaved) await page.keyboard.press('Escape')
    }
    await expect(viewing).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 15_000 })
}

async function openHistory(page: Page, name: string): Promise<Locator> {
  await page.locator('.snippets-section .row', { hasText: name }).first().click()
  const view = page.getByRole('region', { name: 'Snippet', exact: true })
  await snippetMoreMenu(page).click()
  await page.getByRole('menuitem', { name: 'History' }).click()
  // Docked beside the snippet, which stays open.
  await expect(view).toBeVisible()
  return page.getByRole('complementary', { name: /^History — / })
}

async function dragGripLeft(page: Page, panel: Locator): Promise<void> {
  const grip = await boxOf(panel.locator('.hist-grip'))
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x - 120, grip.y + grip.height / 2, { steps: 6 })
  await page.mouse.up()
}

test('History is in the ⋯ menu only, also for a snippet with no versions yet', async ({ page }) => {
  await createSnippet(page, 'Fresh note', 'replicas: 1')
  await page.locator('.snippets-section .row', { hasText: 'Fresh note' }).first().click()
  await expect(docActions(page).getByRole('button', { name: 'History', exact: true })).toHaveCount(
    0
  )
  await snippetMoreMenu(page).click()
  await page.getByRole('menuitem', { name: 'History' }).click()
  const panel = page.getByRole('complementary', { name: /^History — / })
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('No earlier versions yet')
})

test('one version draws no diff; the diff appears once a second is saved', async ({ page }) => {
  await createSnippet(page, 'Single note', 'replicas: 1')
  const panel = await openHistory(page, 'Single note')
  await expect(panel).toContainText('No earlier versions yet')
  await expect(panel.locator('.hist-version')).toHaveCount(1)
  await expect(panel.locator('.hist-diff')).toHaveCount(0)
  await expect(panel.locator('.monaco-diff-editor')).toHaveCount(0)

  await editSnippet(page, 'Single note', 'replicas: 3')
  await expect(panel.locator('.hist-version')).toHaveCount(2)
  await expect(panel).not.toContainText('No earlier versions yet')
  await expect(panel.locator('.hist-diff .monaco-diff-editor')).toBeVisible()
  await expect(panel.locator('.hist-diff')).toContainText('replicas: 3')
  await expect(panel.locator('.hist-diff')).toContainText('replicas: 1')
})

test('two edits become two versions, each diffed against its predecessor', async ({
  app,
  page
}) => {
  await createSnippet(page, 'Rollout plan', 'replicas: 1')
  await editSnippet(page, 'Rollout plan', 'replicas: 3')
  await editSnippet(page, 'Rollout plan', 'replicas: 5')

  const dialog = await openHistory(page, 'Rollout plan')
  await expect(dialog).toBeVisible()
  const versions = dialog.locator('.hist-version')
  await expect(versions).toHaveCount(3)
  await expect(versions.first()).toContainText('Current')

  await expect(dialog.locator('.hist-diff .view-line').first()).toBeVisible()
  await expect(dialog.locator('.hist-diff')).toContainText('replicas: 5')

  await versions.last().click()
  await expect(dialog.locator('.hist-diff')).toContainText('replicas: 1')

  await app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })
  await dialog.getByRole('button', { name: 'Copy this version' }).click()
  await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible()
  await expect.poll(() => clipboardText(app)).toBe('replicas: 1')
})

test('a name-only edit adds no version', async ({ page }) => {
  await createSnippet(page, 'Endpoint note', 'GET /v1/users')
  await editSnippet(page, 'Endpoint note', 'GET /v2/users')

  // The un-named handle: the document re-titles itself on Edit.
  await page.locator('.snippets-section .row', { hasText: 'Endpoint note' }).first().click()
  const view = snippetDoc(page)
  await editInPlace(page)
  await view.getByPlaceholder('Snippet name…').fill('Endpoint note v2')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()

  const dialog = await openHistory(page, 'Endpoint note v2')
  await expect(dialog.locator('.hist-version')).toHaveCount(2)
})

test("a secret snippet's history opens masked, copies masked, reveals on demand", async ({
  app,
  page
}) => {
  await createSnippet(page, 'Prod token', 'sk-live-OLD', { isSecret: true })
  await editSnippet(page, 'Prod token', 'sk-live-NEW')

  const dialog = await openHistory(page, 'Prod token')
  await expect(dialog.locator('.secret-mask')).toBeVisible()
  await expect(dialog.locator('.hist-diff .view-line')).toHaveCount(0)

  // Current is the snippet itself and has no copy, so the older version is the one copied.
  await dialog.locator('.hist-version').last().click()
  await app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })
  await dialog.getByRole('button', { name: 'Copy this version' }).click()
  await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible()
  await expect.poll(() => clipboardText(app)).toBe('sk-live-OLD')
  await expect(dialog.locator('.secret-mask')).toBeVisible()

  await dialog.getByRole('button', { name: 'Show', exact: true }).click()
  await expect(dialog.locator('.secret-mask')).toHaveCount(0)
  await expect(dialog.locator('.hist-diff')).toContainText('sk-live-OLD')
})

const LONG = `curl -fsS -o /dev/null -w "%{http_code}\\n" https://example.com/health/${'x'.repeat(160)}`

test('the history diff wraps a long line instead of scrolling sideways', async ({ page }) => {
  await createSnippet(page, 'Wrapped', LONG)
  await editSnippet(page, 'Wrapped', `${LONG} ggg`)
  const panel = await openHistory(page, 'Wrapped')
  await expect(panel.locator('.hist-diff .view-line').first()).toBeVisible()

  const overflow = await page.evaluate(() => {
    const pane = document.querySelector('.hist-diff')?.getBoundingClientRect()
    if (!pane) throw new Error('no history diff')
    // Inline mode keeps the original editor alive but hidden; removed lines are view zones.
    const lines = [
      ...document.querySelectorAll(
        '.hist-diff .editor.modified .view-lines .view-line span, .hist-diff .view-zones .view-line span'
      )
    ]
    return Math.max(...lines.map((line) => line.getBoundingClientRect().right)) - pane.right
  })
  expect(overflow).toBeLessThanOrEqual(1)
})

test('the copy action sits on the selected version, not in a footer', async ({ page }) => {
  await createSnippet(page, 'Banded', 'v1')
  await editSnippet(page, 'Banded', 'v2')
  const panel = await openHistory(page, 'Banded')
  const band = panel.locator('.hist-band')

  await expect(band).toContainText('This is the current version')
  await expect(band.locator('.hb-stats .add')).toHaveText('+1')
  await expect(band.locator('.hb-stats .del')).toHaveText('−1')
  await expect(panel.getByRole('button', { name: 'Copy this version' })).toHaveCount(0)

  await panel.locator('.hist-version').last().click()
  await expect(band).toContainText('→ Current')
  await expect(band.getByRole('button', { name: 'Copy this version' })).toBeVisible()
  await expect(panel.locator('.hist-version').last()).toHaveAttribute('aria-current', 'true')
})

test('the panel resizes from its left edge, and a double-click resets it', async ({ page }) => {
  await createSnippet(page, 'Resizable', 'a')
  await editSnippet(page, 'Resizable', 'b')
  const panel = await openHistory(page, 'Resizable')
  const width = async (): Promise<number> => (await boxOf(panel)).width
  const before = await width()

  await dragGripLeft(page, panel)
  expect(await width()).toBeGreaterThan(before + 100)

  await panel.locator('.hist-grip').dblclick()
  expect(Math.round(await width())).toBe(Math.round(before))
})

test('the panel keeps its width across a relaunch', async () => {
  const dir = freshProfileDir()
  try {
    const first = await launchApp(dir)
    let page = await firstReadyPage(first)
    await createSnippet(page, 'Remembered', 'a')
    await editSnippet(page, 'Remembered', 'b')
    let panel = await openHistory(page, 'Remembered')
    await dragGripLeft(page, panel)
    const widened = Math.round((await boxOf(panel)).width)
    await first.close()

    const second = await launchApp(dir)
    page = await firstReadyPage(second)
    await showPanel(page, 'snippets')
    panel = await openHistory(page, 'Remembered')
    expect(Math.round((await boxOf(panel)).width)).toBe(widened)
    await second.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
