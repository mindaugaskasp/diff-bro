import type { Locator, Page } from '@playwright/test'
import { hasAppeared } from './hasAppeared.ts'

export async function pickMenuItem(page: Page, top: string, label: string): Promise<void> {
  await page.locator('.menubar').getByRole('button', { name: top, exact: true }).click()
  await page.locator('.menubar .menu > .dropdown').getByText(label, { exact: true }).click()
}

export async function showPanel(page: Page, panel: string): Promise<void> {
  const navButton = page.locator(`.sidebar-nav [data-value="${panel}"]`)
  if ((await navButton.getAttribute('aria-pressed')) !== 'true') await navButton.click()
}

export async function closeSnippetTab(page: Page): Promise<void> {
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  const ask = page.getByRole('dialog', { name: 'Close snippet?' })
  if (await hasAppeared(ask, 2000)) await ask.getByRole('button', { name: 'Close it' }).click()
  await page.getByRole('region', { name: 'New snippet' }).waitFor({ state: 'detached' })
}

// Settings ignores Escape, and asks about unsaved changes on Close: save them when there are any.
export async function closeSettingsDialog(page: Page): Promise<void> {
  const dlg = page.getByRole('dialog', { name: 'Settings', exact: true })
  const actions = dlg.locator(':scope > .dialog-actions')
  const save = actions.getByRole('button', { name: 'Save', exact: true })
  const button = (await save.isEnabled()) ? save : actions.getByRole('button', { name: 'Close' })
  await button.click()
  await dlg.waitFor({ state: 'detached' })
}

export async function setTheme(page: Page, label: string): Promise<void> {
  await pickMenuItem(page, 'File', 'Settings…')
  const dlg = page.getByRole('dialog', { name: 'Settings', exact: true })
  await dlg.getByRole('button', { name: `Use the ${label} theme` }).click()
  const save = dlg.locator(':scope > .dialog-actions .btn-primary')
  if (await save.isEnabled()) await save.click()
  await closeSettingsDialog(page)
}

// The start surface offers Pasted text; once a comparison is up, the toolbar's Paste mode does.
export async function enterPasteMode(page: Page): Promise<void> {
  const start = page.locator('.start-surface').getByRole('button', { name: 'Pasted text' })
  const toggle = page.locator('.toolbar').getByRole('button', { name: 'Paste mode' })
  await start.or(toggle).first().waitFor()
  await ((await start.isVisible()) ? start : toggle).click()
}

export async function compareTexts(page: Page, original: string, changed: string): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(original)
  await page.getByPlaceholder('Paste or type the changed text').fill(changed)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
}

// The only status band carrying all three counts (added / changed / removed) at once.
export async function loadStructureDiff(page: Page): Promise<void> {
  await compareTexts(
    page,
    '{\n  "a": 1,\n  "b": 2,\n  "gone": 3\n}',
    '{\n  "a": 9,\n  "b": 2,\n  "added": 4\n}'
  )
  await page
    .locator('.toolbar')
    .getByRole('button', { name: /^View\b/ })
    .click()
  await page.getByRole('checkbox', { name: 'Structure' }).check()
  await page.keyboard.press('Escape')
  await page.locator('.status-band').waitFor()
}

const isShown = (locator: Locator): Promise<boolean> => locator.isVisible().catch(() => false)

// A dialog the clear raised has to go too, or its backdrop swallows the next surface's clicks.
async function closeActiveComparison(page: Page): Promise<void> {
  const close = page.locator('.diff-tabs .tab.active .tab-close')
  if (!(await isShown(close))) return
  await close.click()
  const confirm = page.getByRole('dialog', { name: 'Close comparison?' })
  if (await isShown(confirm)) await confirm.getByRole('button', { name: 'Close it' }).click()
}

export async function clearComparison(page: Page): Promise<void> {
  await closeActiveComparison(page)
  const backdrop = page.locator('.dialog-backdrop')
  while (await backdrop.count()) {
    await page.keyboard.press('Escape')
    await backdrop.first().waitFor({ state: 'detached' })
  }
  await page.locator('.monaco-diff-editor, .waiting').waitFor({ state: 'detached' })
}

export async function openSettingsPage(page: Page, group: string, name: string): Promise<Locator> {
  await pickMenuItem(page, 'File', 'Settings…')
  const dlg = page.getByRole('dialog', { name: 'Settings' })
  await dlg.waitFor()
  const navEntry = dlg.locator('.settings-nav').getByRole('button', { name, exact: true })
  if (!(await navEntry.isVisible()))
    await dlg.getByRole('button', { name: group, exact: true }).click()
  await navEntry.click()
  return dlg
}

export const stayOpen = (): Promise<void> => Promise.resolve()

export async function openReviewSnippet(page: Page): Promise<void> {
  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
}

export const closeReviewSnippet = (page: Page): Promise<void> =>
  page.getByRole('button', { name: /^Close Example — Claude review/ }).click()
