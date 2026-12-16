import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  clickAppMenuItem,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  test
} from '../../Support/fixtures.ts'

// The zoom is a reading preference: it outlives a quit until it is reset.
const level = (page: Page): Locator => page.locator('.zoom-level')

async function relaunch(
  profileDir: string,
  act: (app: ElectronApplication, page: Page) => Promise<void>
): Promise<void> {
  const app = await launchApp(profileDir)
  try {
    await act(app, await firstReadyPage(app))
  } finally {
    await app.close()
  }
}

test('the zoom comes back after a quit, and Reset sends it back to 100%', async () => {
  const profileDir = freshProfileDir()
  try {
    await relaunch(profileDir, async (app, page) => {
      await clickAppMenuItem(app, 'Zoom In')
      await clickAppMenuItem(app, 'Zoom In')
      await expect(level(page)).toHaveText('125%')
    })
    await relaunch(profileDir, async (app, page) => {
      await expect(level(page)).toHaveText('125%')
      await clickAppMenuItem(app, 'Reset Zoom')
      await expect(level(page)).toHaveCount(0)
    })
    await relaunch(profileDir, async (_app, page) => {
      await expect(page.locator('.toolbar')).toBeVisible()
      await expect(level(page)).toHaveCount(0)
    })
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
  }
})
