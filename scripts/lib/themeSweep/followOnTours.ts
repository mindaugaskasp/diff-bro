import type { Page } from '@playwright/test'
import { hasAppeared } from './hasAppeared.ts'
import { forgetSavedSamples } from './storeEdits.ts'
import { finishCoreTour } from './tours.ts'

async function startFollowOnTour(page: Page, name: string): Promise<void> {
  await finishCoreTour(page)
  await page.locator('.tour-done').getByRole('button', { name, exact: true }).click()
  await page.locator('.coach-mark').waitFor()
}

export async function showBlankStep(page: Page): Promise<void> {
  await startFollowOnTour(page, 'Snippets')
  await page.locator('[data-tour="snippet-new"]').click()
  await page.locator('.coach-mark .cm-token').first().waitFor()
}

export async function showDropZone(page: Page): Promise<void> {
  await startFollowOnTour(page, 'Diagrams')
  await page
    .locator('.snippets-section .row')
    .filter({ has: page.locator('.nm', { hasText: /^Example — Mermaid diagram$/ }) })
    .locator('.entry')
    .click()
  await page.locator('#toolbar-doc-actions').getByRole('button', { name: 'Compare with…' }).click()
  await page.locator('.target-ring.zone').waitFor()
}

async function closeTourTab(page: Page): Promise<void> {
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  const ask = page.getByRole('dialog')
  if (await hasAppeared(ask, 800))
    await ask
      .getByRole('button', { name: /^Close/ })
      .first()
      .click()
  await page.waitForTimeout(150)
}

// Twenty themes of leftover tour tabs would fill the strip.
export async function leaveFollowOnTour(page: Page): Promise<void> {
  await page.locator('.coach-mark').getByRole('button', { name: 'Skip' }).click()
  await forgetSavedSamples(page)
  const opened = page.locator('.diff-tabs .tab', { hasText: /config-v1\.json|Example —|Untitled/ })
  while (await opened.count()) {
    await opened.first().click()
    await closeTourTab(page)
  }
  await page.locator('.status-band').waitFor()
}
