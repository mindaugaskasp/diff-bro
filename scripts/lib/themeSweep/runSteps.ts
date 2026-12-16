import type { Page } from '@playwright/test'
import { closeSettingsDialog, closeSnippetTab, showPanel } from './pageSteps.ts'
import { enablePythonInSettings } from './settingsPanes.ts'
import type { SweepContext } from './Surface.ts'

// A real failing run, so the pane is measured with stderr on its wash.
export async function openRunPane(page: Page, { app }: SweepContext): Promise<void> {
  await enablePythonInSettings(page, app)
  await closeSettingsDialog(page)
  await showPanel(page, 'snippets')
  await page.locator('[data-tour="snippet-new"]').click()
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.locator('.monaco-editor').first().click()
  await page.keyboard.insertText('#!/usr/bin/env python3\nprint("ok")\nraise ValueError("nope")')
  const run = page.locator('#toolbar-doc-actions').getByRole('button', { name: 'Run', exact: true })
  await run.click()
  await page.locator('.run-state.failed').waitFor()
}

export async function openRunGutter(page: Page, context: SweepContext): Promise<void> {
  await openRunPane(page, context)
  await page.locator('.snippet-doc:visible .line-numbers').filter({ hasText: /^2$/ }).hover()
  await page.locator('.run-gutter').waitFor()
}

export async function closeRunPane(page: Page): Promise<void> {
  await page.getByRole('region', { name: 'Output' }).getByRole('button', { name: 'Close' }).click()
  await closeSnippetTab(page)
}
