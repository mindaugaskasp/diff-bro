import { rmSync } from 'node:fs'
import {
  test,
  expect,
  launchApp,
  freshUserDataDir,
  firstReadyPage,
  clickAppMenuItem
} from './fixtures.mjs'

// The zoom is a reading preference: it outlives a quit until it is reset.
const level = (page) => page.locator('.zoom-level')

async function relaunch(userDataDir, act) {
  const app = await launchApp(userDataDir)
  try {
    await act(app, await firstReadyPage(app))
  } finally {
    await app.close()
  }
}

test('the zoom comes back after a quit, and Reset sends it back to 100%', async () => {
  const userDataDir = freshUserDataDir()
  try {
    await relaunch(userDataDir, async (app, page) => {
      await clickAppMenuItem(app, 'Zoom In')
      await clickAppMenuItem(app, 'Zoom In')
      await expect(level(page)).toHaveText('125%')
    })
    await relaunch(userDataDir, async (app, page) => {
      await expect(level(page)).toHaveText('125%')
      await clickAppMenuItem(app, 'Reset Zoom')
      await expect(level(page)).toHaveCount(0)
    })
    await relaunch(userDataDir, async (_app, page) => {
      await expect(page.locator('.toolbar')).toBeVisible()
      await expect(level(page)).toHaveCount(0)
    })
  } finally {
    rmSync(userDataDir, { recursive: true, force: true })
  }
})
