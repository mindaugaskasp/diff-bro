import type { Page } from '@playwright/test'
import { hasAppeared } from './hasAppeared.ts'

export async function closeOpenedTabs(page: Page): Promise<void> {
  const opened = page.getByRole('region', { name: 'New snippet' })
  while (await opened.count()) {
    await page.locator('.diff-tabs .tab.active .tab-close').click()
    const ask = page.getByRole('dialog', { name: 'Close snippet?' })
    if (await hasAppeared(ask, 1500)) await ask.getByRole('button', { name: 'Close it' }).click()
    await page.waitForTimeout(150)
  }
}
