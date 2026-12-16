import type { ElectronApplication, JSHandle, Page } from '@playwright/test'
import {
  clickAppMenuItem,
  expect,
  openViewMenu,
  saveSettings,
  test
} from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

// Launch-only: the fold is driven by real measurement, and the checkbox faults
// these controls used to carry are computed styles jsdom does not have.

async function pasteCompare(page: Page, left: string, right: string): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

async function shrinkToMinimum(app: ElectronApplication, page: Page): Promise<JSHandle> {
  const win = await app.browserWindow(page)
  await win.evaluate((shown: Electron.BrowserWindow) => {
    const [width = 0, height = 0] = shown.getMinimumSize()
    shown.setBounds({ width, height })
  })
  return win
}

const setZoomLevel = (win: JSHandle, level: number): Promise<void> =>
  win.evaluate((shown: Electron.BrowserWindow, zoom: number) => {
    shown.webContents.setZoomLevel(zoom)
  }, level)

async function switchToPseudolocale(app: ElectronApplication, page: Page): Promise<void> {
  await clickAppMenuItem(app, 'Settings…')
  await page.getByRole('combobox', { name: /Language|Łàńğūàğé/u }).selectOption('en-XA')
  await saveSettings(page)
}

test('the display options open, toggle, and close again', async ({ page }) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  const sideBySide = page.locator('.monaco-diff-editor.side-by-side')
  await expect(sideBySide).toHaveCount(1)

  await openViewMenu(page)
  await page.getByRole('checkbox', { name: 'Split view' }).uncheck()
  await expect(sideBySide).toHaveCount(0)

  // Escape closes it, and does not also close something behind it.
  await page.keyboard.press('Escape')
  await expect(page.getByRole('group', { name: 'View' })).toBeHidden()
})

test('a press outside closes the panel', async ({ page }) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  await openViewMenu(page)
  await page.mouse.click(400, 400)
  await expect(page.getByRole('group', { name: 'View' })).toBeHidden()
})

test('an unavailable option is disabled and says why', async ({ page }) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  await openViewMenu(page)

  const structure = page.getByRole('checkbox', { name: 'Structure' })
  await expect(structure).toBeDisabled()
  await expect(page.locator('.popover-row', { hasText: 'Structure' })).toContainText(
    'no structured view'
  )
})

// Split view and diagram focus default to on, so counting enabled options would mean nothing.
test('the count chip tracks changed options, not enabled ones', async ({ page }) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  const chip = page.locator('.btn-count')
  await expect(chip).toBeHidden()

  await openViewMenu(page)
  await page.getByRole('checkbox', { name: 'Ignore whitespace' }).check()
  await expect(chip).toHaveText('1')

  await page.getByRole('checkbox', { name: 'Split view' }).uncheck()
  await expect(chip).toHaveText('2')
})

// Unset, color-scheme painted a light box on the dark themes and accent-color wore the OS accent.
test('the option controls follow the theme, not the OS', async ({ page }) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  await page.evaluate(() => {
    document.documentElement.dataset['theme'] = 'matrix'
  })
  await openViewMenu(page)

  const box = page.getByRole('checkbox', { name: 'Split view' })
  expect(await box.evaluate((element) => getComputedStyle(element).colorScheme)).toBe('dark')

  const accent = await box.evaluate((element) => {
    const own = getComputedStyle(element).accentColor
    const probe = document.createElement('span')
    probe.style.color = 'var(--accent)'
    document.body.append(probe)
    const themeAccent = getComputedStyle(probe).color
    probe.remove()
    return { own, themeAccent }
  })
  expect(accent.own).toBe(accent.themeAccent)
})

// ToolbarOverflow has two roots, so AppToolbar's scoped `.group` rules once stopped reaching it.
test('the document actions keep the toolbar cluster gap between them', async ({ page }) => {
  await pasteCompare(page, 'a\nb', 'a\nc')

  const row = await page.locator('.group.actions').evaluate((element) => {
    const rects = [...element.children].map((child) => child.getBoundingClientRect())
    const gaps: number[] = []
    let previous: DOMRect | undefined
    for (const rect of rects) {
      if (previous) gaps.push(Math.round(rect.x - (previous.x + previous.width)))
      previous = rect
    }
    return {
      display: getComputedStyle(element).display,
      gaps,
      heights: rects.map((rect) => Math.round(rect.height))
    }
  })

  expect(row.display).toBe('flex')
  expect(row.gaps.length).toBeGreaterThan(2)
  expect(row.gaps).toEqual(row.gaps.map(() => 6))
  expect(new Set(row.heights).size).toBe(1)
})

// The backdrop once covered the trigger, so hover and the pointer cursor went to it.
test('the View trigger stays pressable while its panel is open', async ({ page }) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  const trigger = page.locator('.toolbar .anchor > .btn').first()
  await openViewMenu(page)

  const box = await boxOf(trigger)
  const onTop = await page.evaluate(
    ({ x, y }) => {
      const element = document.elementFromPoint(x, y)
      if (element === null) throw new Error('nothing under the trigger')
      return {
        isBackdrop: element.closest('.popover-backdrop') !== null,
        cursor: getComputedStyle(element).cursor
      }
    },
    { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  )
  expect(onTop.isBackdrop).toBe(false)
  expect(onTop.cursor).toBe('pointer')

  // And it still closes on its own press rather than the backdrop swallowing it.
  await trigger.click()
  await expect(page.getByRole('group', { name: 'View' })).toBeHidden()
})

// #144: only a row that cannot hold the glyphs folds — never Save, never its word.
test('every action but Save is a glyph, and squeezed the bar folds glyphs, not Save', async ({
  app,
  page
}) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  const actions = page.locator('.group.actions [data-action]')
  const save = page.locator('.group.actions [data-action="save"]')
  const more = page.getByRole('button', { name: /More actions|Ṁōřé àçţĩōńş/u })
  const wordedActions = (): Promise<(string | undefined)[]> =>
    actions.evaluateAll((els) =>
      els
        .filter((element) => element.textContent.trim())
        .map((element) => element.dataset['action'])
    )

  const all = await actions.count()
  expect(all).toBeGreaterThan(3)
  expect(await wordedActions()).toEqual(['save'])
  await expect(more).toBeHidden()

  const win = await shrinkToMinimum(app, page)
  await switchToPseudolocale(app, page)
  await setZoomLevel(win, 6)

  await expect(more).toBeVisible()
  expect(await actions.count()).toBeLessThan(all)
  await expect(save).toBeVisible()
  expect(await wordedActions()).toEqual(['save'])
})

// Nothing folds short of the minimum window, the longest locale and a large zoom.
test('the overflow menu appears only when the row runs out of room', async ({ app, page }) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  // Named in both locales: the fold only fires after the switch to en-XA.
  const more = page.getByRole('button', { name: /More actions|Ṁōřé àçţĩōńş/u })
  await expect(more).toBeHidden()
  await expect(page.getByRole('button', { name: 'Capture', exact: true })).toBeVisible()

  const win = await shrinkToMinimum(app, page)
  // Still inline at the minimum: the View menu alone bought enough room.
  await expect(more).toBeHidden()

  await switchToPseudolocale(app, page)
  await setZoomLevel(win, 6)

  await expect(more).toBeVisible()
  // And what folded is reachable, not lost.
  await more.click()
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('menuitem').first()).toBeVisible()
})

// Unfolding unmounted the anchor while `open` stayed true, leaving a backdrop that ate the next click.
test('unfolding the row while its menu is open takes the backdrop with it', async ({
  app,
  page
}) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  const more = page.getByRole('button', { name: /More actions|Ṁōřé àçţĩōńş/u })
  const win = await shrinkToMinimum(app, page)

  await switchToPseudolocale(app, page)
  await setZoomLevel(win, 6)

  await expect(more).toBeVisible()
  await more.click()
  await expect(page.getByRole('menu')).toBeVisible()

  await setZoomLevel(win, 0)
  await expect(more).toBeHidden()

  await expect(page.locator('.popover-backdrop')).toHaveCount(0)
})
