import type { Locator, Page } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSide, test } from '../../Support/fixtures.ts'

// The strip once asked the active tab "anything in THIS mode?" and every other
// tab "anything at all?", so a mode switch hid a loaded comparison.

const tabs = (page: Page): Locator => page.locator('.diff-tabs .tab')
const addTab = (page: Page): Locator =>
  page.locator('.diff-tabs').getByRole('button', { name: 'New comparison', exact: true })

test('switching to paste mode on a file comparison keeps its tab, and + opens a fresh one', async ({
  app,
  page
}) => {
  const dir = mkdtempSync(join(tmpdir(), 'strip-mode-'))
  try {
    writeFileSync(join(dir, 'alpha.txt'), 'one\ntwo\n')
    writeFileSync(join(dir, 'beta.txt'), 'one\nthree\n')
    await openSide(app, page, 'left', join(dir, 'alpha.txt'))
    await openSide(app, page, 'right', join(dir, 'beta.txt'))
    await expect(page.locator('.diff-container')).toBeVisible()
    await expect(tabs(page)).toHaveCount(1)

    await page.getByRole('button', { name: 'Paste mode' }).click()
    await expect(tabs(page)).toHaveCount(1)
    await expect(tabs(page).first()).toContainText('alpha.txt')

    await addTab(page).click()
    await expect(tabs(page)).toHaveCount(2)
    await tabs(page).first().locator('.tab-open').click()
    await expect(tabs(page).first()).toContainText('alpha.txt')
    await expect(tabs(page).first()).toHaveClass(/active/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
