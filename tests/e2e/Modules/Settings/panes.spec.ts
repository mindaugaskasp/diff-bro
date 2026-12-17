import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { expect, openSettings, openSettingsPage, test } from '../../Support/fixtures.ts'

interface BoxStyle {
  readonly border: string
  readonly radius: string
  readonly display: string
}

async function boundsOf(
  box: Locator
): Promise<{ x: number; y: number; width: number; height: number }> {
  const bounds = await box.boundingBox()
  if (bounds === null) throw new Error('the Settings dialog is off screen')
  return bounds
}

const boxStyleOf = (path: Locator): Promise<BoxStyle> =>
  path.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      border: style.borderTopWidth,
      radius: style.borderTopLeftRadius,
      display: style.display
    }
  })

// Only the selected pane renders; the rail used to be one long scroll.
test.describe('Settings domain panes', () => {
  test('opens on Appearance and switches panes from the left rail', async ({ page }) => {
    await openSettings(page)

    await expect(page.getByRole('button', { name: 'Use the Light theme' })).toBeVisible()
    await expect(page.getByText('Show tags on sidebar rows')).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Data folder' })).toBeHidden()

    await openSettingsPage(page, 'Behaviour')
    await expect(page.getByText('Show tags on sidebar rows')).toBeVisible()

    await openSettingsPage(page, 'Storage')
    await expect(page.getByRole('heading', { name: 'Data folder' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Use the Light theme' })).toBeHidden()

    await openSettingsPage(page, 'Limits')
    await expect(page.getByRole('spinbutton', { name: 'Spreadsheet MB' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Data folder' })).toBeHidden()

    await openSettingsPage(page, 'Logs')
    await expect(page.getByRole('heading', { name: 'Logs' })).toBeVisible()
  })
})

// Scoped styles cannot reach into a child: a pane that skipped the shared CSS drew its path bare.
test('the Terminal pane is styled like every other Settings pane', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Storage')
  const storageBox = await boxStyleOf(dialog.locator('.path'))
  expect(storageBox.display).toBe('flex')
  expect(Number.parseFloat(storageBox.border)).toBeGreaterThan(0)

  await openSettingsPage(page, 'Terminal')
  await expect(dialog.locator('.path')).toBeVisible()
  const cliBox = await boxStyleOf(dialog.locator('.path'))
  expect(cliBox).toEqual(storageBox)
})

// A dialog that resized between pages moved the next rail item out from under the pointer.
async function shrinkToMinimum(app: ElectronApplication, page: Page): Promise<void> {
  const win = await app.browserWindow(page)
  await win.evaluate((shown: Electron.BrowserWindow) => {
    const [width = 0, height = 0] = shown.getMinimumSize()
    shown.setBounds({ width, height })
  })
}

test('the dialog keeps one height across every pane', async ({ app, page }) => {
  await shrinkToMinimum(app, page)
  await openSettings(page)
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  const pages = ['Appearance', 'Behaviour', 'Quick look-up', 'Languages', 'Claude', 'Terminal']
  pages.push('Email', 'Storage', 'Limits', 'Logs')

  const heights: Record<string, number> = {}
  for (const name of pages) {
    await openSettingsPage(page, name)
    heights[name] = Math.round((await boundsOf(dialog)).height)
  }

  const seen = [...new Set(Object.values(heights))]
  expect(seen, `pane heights differ: ${JSON.stringify(heights)}`).toHaveLength(1)

  // A pane taller than the box scrolls inside it rather than growing the dialog.
  await openSettingsPage(page, 'Storage')
  const isScrolling = await dialog
    .locator('.settings-pane')
    .evaluate(
      (pane) => pane.scrollHeight > pane.clientHeight && getComputedStyle(pane).overflowY === 'auto'
    )
  expect(isScrolling).toBe(true)
})

// 3a406d5e grew the pane and left the dialog short of the height asked for, as the
// header and actions keep theirs. The share of the window is the design's, not a pixel count.
test('at the default window the dialog takes most of the window height', async ({ page }) => {
  await openSettings(page)
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  const viewportHeight = await page.evaluate(() => innerHeight)
  expect((await boundsOf(dialog)).height / viewportHeight).toBeGreaterThan(0.65)
})

// The thumb was border-grey on a transparent track, invisible exactly when more lay below.
test('the pane that scrolls says so: a real gutter and a visible bar', async ({ app, page }) => {
  await shrinkToMinimum(app, page)
  const dialog = await openSettingsPage(page, 'Storage')

  const metrics = await dialog.locator('.settings-pane').evaluate((pane) => ({
    isOverflowing: pane.scrollHeight > pane.clientHeight,
    paddingRight: Number.parseFloat(getComputedStyle(pane).paddingRight),
    barWidth: pane instanceof HTMLElement ? pane.offsetWidth - pane.clientWidth : 0
  }))

  expect(metrics.isOverflowing).toBe(true)
  expect(metrics.paddingRight).toBeGreaterThanOrEqual(16)
  // macOS overlay bars take no layout space and paint only mid-scroll.
  expect(metrics.barWidth).toBeGreaterThanOrEqual(6)
})

test('at the smallest window the dialog fits and keeps its actions in view', async ({
  app,
  page
}) => {
  const win = await app.browserWindow(page)
  await win.evaluate((shown: Electron.BrowserWindow) => {
    const [width = 0, height = 0] = shown.getMinimumSize()
    shown.setBounds({ width, height })
  })
  const dialog = await openSettingsPage(page, 'Storage')

  const box = await boundsOf(dialog)
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
  const actions = dialog.locator(':scope > .dialog-actions')
  await expect(actions.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 })
  await expect(actions.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })

  const scrollers = await dialog.evaluate((panel) =>
    [panel.querySelector('.dialog-body'), panel.querySelector('.settings-pane')].map((scroller) => {
      if (scroller === null) throw new Error('a Settings scroller is missing')
      return scroller.scrollHeight > scroller.clientHeight
    })
  )
  expect(scrollers).toEqual([false, true])
})

test('Escape does not close Settings', async ({ page }) => {
  await openSettings(page)
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
})

const styleOf = (part: Locator): Promise<{ size: string; ink: string }> =>
  part.evaluate((element) => ({
    size: getComputedStyle(element).fontSize,
    ink: getComputedStyle(element).color
  }))

test('a setting note sits under its label, smaller and in the meta ink', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Behaviour')
  const toggle = dialog.locator('.setting-toggle').first()
  const note = dialog.locator('.setting-toggle + .setting-note').first()
  const [labelBox, noteBox] = await Promise.all([boundsOf(toggle.locator('span')), boundsOf(note)])
  expect(Math.abs(noteBox.x - labelBox.x)).toBeLessThanOrEqual(1)
  expect(noteBox.y - (labelBox.y + labelBox.height)).toBeLessThanOrEqual(6)
  const label = await styleOf(toggle)
  const shown = await styleOf(note)
  expect(shown.size).toBe('12px')
  expect(shown.ink).not.toBe(label.ink)
})

test('the pane height follows the window, up to 700px; a field stops at 420px', async ({
  app,
  page
}) => {
  const win = await app.browserWindow(page)
  await win.evaluate((shown: Electron.BrowserWindow) => {
    shown.setBounds({ width: 1400, height: 900 })
  })
  const dialog = await openSettingsPage(page, 'Quick look-up')
  const room = await page.evaluate(() => Math.min(innerHeight * 0.72, 700))
  const body = await boundsOf(dialog.locator('.settings-body'))
  expect(Math.abs(body.height - room)).toBeLessThanOrEqual(1)
  expect((await boundsOf(dialog.locator('.capture-field'))).width).toBeLessThanOrEqual(420)
})
