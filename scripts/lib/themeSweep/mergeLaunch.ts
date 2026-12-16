import type { Page } from '@playwright/test'
import { type ConflictRepo, mergeConflictRepo, mergeWalkRepo } from './scratchRepos.ts'
import { launchAlongside } from './secondLaunch.ts'

const launchMergetool = (profileDir: string, { dir, file }: ConflictRepo): Promise<void> =>
  launchAlongside([`--user-data-dir=${profileDir}`, 'mergetool', file, file, file], dir)

// The merge arrives through a second process whose focus() does not reliably raise the window.
export async function openMerge(page: Page, profileDir: string): Promise<void> {
  await launchMergetool(profileDir, mergeConflictRepo())
  await page.bringToFront()
  await page.locator('.merge-view').waitFor({ timeout: 20000 })
  await page.locator('.merge-word-theirs').first().waitFor({ timeout: 10000 })
}

export async function openConflictList(page: Page, profileDir: string): Promise<void> {
  await launchMergetool(profileDir, mergeWalkRepo())
  await page.bringToFront()
  await page.getByTestId('conflicts-dialog').waitFor({ timeout: 20000 })
  await page.getByTestId('conflict-row-values.yml').hover()
  await page.getByTestId('conflict-theirs-values.yml').click()
  await page.locator('.cf-row.done').first().waitFor({ timeout: 10000 })
}

export const openWithFile = (profileDir: string, path: string): Promise<void> =>
  launchAlongside([`--user-data-dir=${profileDir}`, path])
