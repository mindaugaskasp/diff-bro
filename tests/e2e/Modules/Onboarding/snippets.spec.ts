import type { Locator, Page } from '@playwright/test'
import { docActions, expect, test } from '../../Support/fixtures.ts'
import { expectRinged, finishCoreTour } from '../../Support/onboardingTour.ts'
import { boxOf } from '../../Support/boxOf.ts'

test.use({ isFreshInstall: true })

const coach = (page: Page): Locator => page.locator('.coach-mark')
const fillDialog = (page: Page): Locator => page.getByRole('dialog', { name: /^Fill in/ })
const copyButton = (page: Page): Locator =>
  docActions(page).getByRole('button', { name: 'Copy', exact: true })
const snippetSaveButton = (page: Page): Locator =>
  docActions(page).getByRole('button', { name: 'Save', exact: true })
const pad = (part: number): string => String(part).padStart(2, '0')
const today = (): string => {
  const now = new Date()
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

async function startFromDoneCard(page: Page): Promise<void> {
  await finishCoreTour(page)
  const done = page.locator('.tour-done')
  await expect(done).toContainText('Two more, a minute each, whenever you like:')
  await done.getByRole('button', { name: 'Snippets', exact: true }).click()
  await expect(done).toHaveCount(0)
  await expect(coach(page)).toContainText('Snippets · 1 of 4')
}

async function pressPlus(page: Page): Promise<void> {
  await expect(coach(page)).toContainText('Keep text you reuse')
  await expectRinged(page, page.locator('[data-tour="snippet-new"]'))
  await page.locator('[data-tour="snippet-new"]').click()
  await expect(coach(page)).toContainText('Snippets · 2 of 4')
}

async function nameAndSave(page: Page): Promise<void> {
  await expect(coach(page)).toContainText('Snippets · 3 of 4')
  await expect(coach(page)).toContainText('Name it, then Save')
  await expect(page.locator('.target-ring')).toHaveCount(2)
  await page.locator('[data-tour="snippet-name"] input').fill('Deploy note')
  await snippetSaveButton(page).click()
  await expect(coach(page)).toContainText('Snippets · 4 of 4')
}

test('+, a blank, name and Save, Copy and fill: the whole Snippets tour', async ({ app, page }) => {
  await startFromDoneCard(page)
  await pressPlus(page)
  await expect(coach(page)).toContainText('Leave a blank to fill in later')
  await expect(coach(page).locator('.cm-body .ql-kbd')).toHaveText(['{{service}}', '{{today}}'])
  await expect(coach(page).locator('.cm-body')).toHaveText(
    'Type anything with a blank in double braces, like {{service}}. {{today}} fills in the date by itself.'
  )

  await page.locator('[data-tour="snippet-body"] .monaco-editor').first().click()
  await page.keyboard.insertText('Deploying {{service}} to staging on {{today}}')
  await nameAndSave(page)

  await expect(coach(page)).toContainText('Copy it, and fill the blank')
  await expectRinged(page, copyButton(page))
  await copyButton(page).click()
  await expect(fillDialog(page)).toBeVisible()
  await expect(coach(page)).toContainText('Fill it, then Copy filled')
  const dialogBox = await boxOf(fillDialog(page))
  const coachBox = await boxOf(coach(page))
  expect(coachBox.x).toBeGreaterThanOrEqual(dialogBox.x + dialogBox.width)

  const fillRow = (name: string): Locator =>
    fillDialog(page).locator('.fill-row', { hasText: name })
  await expect(fillRow('today').getByRole('textbox')).toHaveValue(today())
  await fillRow('service').getByRole('textbox').fill('billing')
  await fillDialog(page).getByRole('button', { name: 'Copy filled' }).click()

  await expect(coach(page)).toHaveCount(0)
  await expect(page.locator('.tour-done')).toHaveCount(0)
  await expect
    .poll(() => app.evaluate(({ clipboard }) => clipboard.readText()))
    .toBe(`Deploying billing to staging on ${today()}`)
})

test('Use a sample fills the line; Cancel in Fill in leaves the tour waiting', async ({ page }) => {
  await startFromDoneCard(page)
  await pressPlus(page)
  await coach(page).getByRole('button', { name: 'Use a sample' }).click()
  await expect(page.locator('[data-tour="snippet-body"] .view-lines')).toHaveText(
    'Deploying {{service}} to staging on {{today}}'
  )
  await nameAndSave(page)

  await copyButton(page).click()
  await fillDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(fillDialog(page)).toHaveCount(0)
  await expect(coach(page)).toContainText('Copy it, and fill the blank')

  await page.keyboard.press('Escape')
  await expect(coach(page)).toContainText('Snippets · 4 of 4')
})

test('closing the tour’s snippet before the end ends it quietly', async ({ page }) => {
  await startFromDoneCard(page)
  await pressPlus(page)
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  await expect(coach(page)).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
