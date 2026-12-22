import type { ElectronApplication, Locator, Page } from '@playwright/test'
import {
  clickAppMenuItem,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openSettings,
  saveSettings,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'

interface Opened {
  readonly app: ElectronApplication
  readonly page: Page
}

// Playwright pins prefers-color-scheme to light unless told not to; null is its typed 'no-override'.
const launchFollowingOs = (dir: string): Promise<ElectronApplication> =>
  launchApp(dir, { colorScheme: null })

const setOs = (app: ElectronApplication, mode: 'dark' | 'light'): Promise<void> =>
  app.evaluate(({ nativeTheme }, source) => {
    Object.assign(nativeTheme, { themeSource: source })
  }, mode)

const shownTheme = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => document.documentElement.dataset['theme'])
const pickedTile = (page: Page): Locator => page.locator('.theme-tile.active')

const withApp =
  (run: (opened: Opened) => Promise<void>): (() => Promise<void>) =>
  async (): Promise<void> => {
    const dir = freshProfileDir()
    const app = await launchFollowingOs(dir)
    try {
      await run({ app, page: await firstReadyPage(app) })
    } finally {
      await app.close()
    }
  }

test(
  'a fresh install follows the OS, live',
  withApp(async ({ app, page }) => {
    await setOs(app, 'dark')
    await expect.poll(() => shownTheme(page)).toBe('dark')
    await setOs(app, 'light')
    await expect.poll(() => shownTheme(page)).toBe('light')

    await openSettings(page)
    await expect(pickedTile(page)).toHaveCount(1)
    await expect(pickedTile(page)).toContainText('System')
  })
)

test(
  'a named theme ignores the OS, and System takes it back',
  withApp(async ({ app, page }) => {
    await setOs(app, 'light')
    await openSettings(page)
    await page.locator('.theme-tile', { hasText: 'Nord' }).click()
    await saveSettings(page)
    await setOs(app, 'dark')
    await page.waitForTimeout(100)
    expect(await shownTheme(page)).toBe('nord')

    await openSettings(page)
    await page.locator('.theme-tile', { hasText: 'System' }).click()
    await saveSettings(page)
    await expect.poll(() => shownTheme(page)).toBe('dark')
  })
)

test(
  'Switch to Light Theme flips what is showing and leaves System',
  withApp(async ({ app, page }) => {
    await setOs(app, 'dark')
    await expect.poll(() => shownTheme(page)).toBe('dark')
    await expect(() => clickAppMenuItem(app, 'Switch to Light Theme')).toPass()
    await expect.poll(() => shownTheme(page)).toBe('light')

    await setOs(app, 'light')
    await setOs(app, 'dark')
    await page.waitForTimeout(100)
    expect(await shownTheme(page)).toBe('light')
    await openSettings(page)
    await expect(pickedTile(page)).toContainText('Light')
  })
)

test('a saved Light survives a relaunch on a dark OS', async () => {
  const dir = freshProfileDir()
  let app = await launchFollowingOs(dir)
  let page = await firstReadyPage(app)
  await openSettings(page)
  await page.locator('.theme-tile', { hasText: 'Light' }).first().click()
  await saveSettings(page)
  await app.close()

  app = await launchFollowingOs(dir)
  try {
    page = await firstReadyPage(app)
    await setOs(app, 'dark')
    await page.waitForTimeout(100)
    expect(await shownTheme(page)).toBe('light')
  } finally {
    await app.close()
  }
})

test(
  'Quick Look follows the OS too',
  withApp(async ({ app, page }) => {
    skipUnlessWindowsMayShow('summons Quick Look')
    await setOs(app, 'dark')
    await expect.poll(() => shownTheme(page)).toBe('dark')
    const [launcher] = await Promise.all([
      app.waitForEvent('window'),
      page.evaluate(() => window.api.quickLookToggle())
    ])
    await launcher.waitForLoadState('domcontentloaded')
    await expect.poll(() => shownTheme(launcher)).toBe('dark')
    await setOs(app, 'light')
    await expect.poll(() => shownTheme(launcher)).toBe('light')
  })
)
