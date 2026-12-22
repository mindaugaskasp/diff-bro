import type { Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openSettings,
  saveSettings,
  test
} from '../../Support/fixtures.ts'
import { inStores } from '../../Support/dialogOpeners.ts'
import { boxOf } from '../../Support/boxOf.ts'

// Only the pseudolocale sees an un-extracted string, and only a real launch sees
// the application menu; `npm run check` proves keys resolve, not that the UI asks.
// en-XA brackets every message (scripts/lib/pseudo.ts): plain ASCII is still hardcoded.
const PSEUDO = /^\[.*\]$/u

const chooseLocale = async (page: Page, id: string): Promise<void> => {
  await openSettings(page)
  await page.getByRole('combobox', { name: /Language|Łàńğūàğé/u }).selectOption(id)
}

const closeDialog = (page: Page): Promise<void> => saveSettings(page)

const firstTopMenu = (page: Page): Locator => page.locator('.menubar').getByRole('menuitem').first()

const nativeMenuLabels = (app: Awaited<ReturnType<typeof launchApp>>): Promise<readonly string[]> =>
  app.evaluate(({ Menu }) => (Menu.getApplicationMenu()?.items ?? []).map((entry) => entry.label))

test('switching language re-renders the chrome and survives a relaunch', async () => {
  const dir = freshProfileDir()
  let app = await launchApp(dir)
  try {
    let page = await firstReadyPage(app)
    await chooseLocale(page, 'en-XA')

    // The picker's own label is in the catalogue, so it flips under itself.
    await expect(page.getByText(/^\[.*\]$/u).first()).toBeVisible()
    await closeDialog(page)

    // The in-app menu is a computed over the catalogue; macOS mounts no in-window
    // bar, so there the native check below is the whole test.
    if (process.platform !== 'darwin') {
      await expect(firstTopMenu(page)).toHaveText(PSEUDO)
      await page.keyboard.press('Escape')
    }

    // The application menu is built in main, so main picked the change up too.
    const nativeLabels = await nativeMenuLabels(app)
    expect(nativeLabels.some((label) => /^\[.*\]$/u.test(label))).toBe(true)

    await app.close()

    // The same profile: settings.json is read back before the menu is built.
    app = await launchApp(dir)
    page = await firstReadyPage(app)
    if (process.platform !== 'darwin') {
      await expect(firstTopMenu(page)).toHaveText(PSEUDO)
      await page.keyboard.press('Escape')
    }
    const afterRelaunch = await nativeMenuLabels(app)
    expect(afterRelaunch.some((label) => /^\[.*\]$/u.test(label))).toBe(true)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

// Many stylesheets set `white-space: nowrap`; the pseudolocale pads ~40%, about
// what German and Finnish do to short UI strings.
test('no control clips its label in a longer language', async ({ page }) => {
  await chooseLocale(page, 'en-XA')
  await closeDialog(page)

  const { clipped, examined } = await page.evaluate(() => {
    const out: string[] = []
    let seen = 0
    for (const element of document.querySelectorAll<HTMLElement>(
      '.btn, .menubar button, .nav-item, .band button'
    )) {
      if (!element.offsetParent) continue
      seen++
      // 1px of slack: sub-pixel layout rounds either way and would flake.
      if (element.scrollWidth > element.clientWidth + 1) {
        out.push(
          `${element.getAttribute('class') ?? ''}: ${element.textContent.trim().slice(0, 40)}`
        )
      }
    }
    return { clipped: out, examined: seen }
  })
  // Or an empty result would mean "found nothing", not "nothing clips".
  expect(examined, 'visible controls the check actually measured').toBeGreaterThan(5)
  expect(clipped, 'controls whose label overflows its box').toEqual([])
})

const clippedIn = (locator: Locator): Promise<string[]> =>
  locator.evaluateAll((els) =>
    els
      .filter(
        (element) =>
          element.scrollWidth > element.clientWidth + 1 ||
          element.scrollHeight > element.clientHeight + 1
      )
      .map(
        (element) =>
          `${element.getAttribute('class') ?? ''}: ${element.textContent.trim().slice(0, 40)}`
      )
  )

test('the daily tip, its Show me and the Tours page fit a longer language', async () => {
  const dir = freshProfileDir()
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await chooseLocale(page, 'en-XA')
    await page.locator('.settings-nav .nav-item').filter({ hasText: /Ţōūřş/u }).click()
    await expect(page.locator('.ts-bring-back .btn')).toBeVisible()
    expect(
      await clippedIn(page.locator('.tours-settings .btn, .tours-settings .setting-toggle'))
    ).toEqual([])
    await closeDialog(page)

    await inStores(
      page,
      `const store = st('onboarding'); store.tips = { ...store.tips, on: true, shownOn: null }; store.noteFront(store.today())`
    )
    const card = page.locator('.daily-tip')
    await expect(card).toBeVisible()
    expect(await clippedIn(card.locator('.btn, .link-btn, .dt-foot, .dt-head'))).toEqual([])
    const box = await boxOf(card)
    const view = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
    expect(box.x + box.width).toBeLessThanOrEqual(view.width)
    expect(box.y + box.height).toBeLessThanOrEqual(view.height)

    await card.locator('.btn-primary').click()
    const note = page.locator('.tip-note')
    await expect(note).toBeVisible()
    expect(await clippedIn(note)).toEqual([])
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
