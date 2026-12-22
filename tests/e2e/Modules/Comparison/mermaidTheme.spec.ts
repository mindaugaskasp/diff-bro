import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  clickAppMenuItem,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  saveSettings,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { afterTwoFrames } from '../../Support/frames.ts'
import { boxOf } from '../../Support/boxOf.ts'

// jsdom renders no SVG; a computed background and a resolved label fill are measurable here.

const PAPER_LIGHT = 'rgb(255, 255, 255)'
const PAPER_DARK = 'rgb(22, 27, 34)'

interface InkSample {
  readonly ink: string
  readonly ground: string
}

interface Reading {
  ink: number | null
}

const rgbOf = (color: string): number[] => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)

const linear = (channel: number): number =>
  channel / 255 <= 0.03928 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4

function luminanceOf(color: string): number {
  const [red = 0, green = 0, blue = 0] = rgbOf(color)
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
}

function contrastBetween(first: string, second: string): number {
  const shades = [luminanceOf(first), luminanceOf(second)]
  return (Math.max(...shades) + 0.05) / (Math.min(...shades) + 0.05)
}

// Mermaid's dark theme writes light text and its default theme dark text. Null
// mid re-render, when the fill can resolve to a keyword rather than a colour.
async function inkLightness(scope: Locator): Promise<number | null> {
  const fill = await scope
    .locator('.mermaid-diagram svg text')
    .first()
    .evaluate((label) => getComputedStyle(label).fill)
  const [red, green, blue] = fill.match(/[\d.]+/g)?.map(Number) ?? []
  if (red === undefined || green === undefined || blue === undefined) return null
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

// One boolean, so a null mid-render is a retry rather than a type error.
const expectInkToSettle = (scope: Locator, isSettled: (ink: number) => boolean): Promise<void> =>
  expect
    .poll(async () => {
      const ink = await inkLightness(scope)
      return ink !== null && isSettled(ink)
    })
    .toBe(true)

async function settledInk(scope: Locator): Promise<number> {
  const reading: Reading = { ink: null }
  await expect
    .poll(async () => {
      reading.ink = await inkLightness(scope)
      return reading.ink
    })
    .not.toBeNull()
  if (reading.ink === null) throw new Error('the diagram never settled on an ink')
  return reading.ink
}

const themeButton = (scope: Locator, label: string): Locator =>
  scope.getByRole('group', { name: 'Theme' }).getByRole('button', { name: label })

async function useDarkTheme(app: ElectronApplication, page: Page): Promise<void> {
  await clickAppMenuItem(app, 'Settings…')
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  await page.getByRole('button', { name: 'Use the Dark theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await saveSettings(page)
}

async function openExample(page: Page): Promise<void> {
  await page
    .locator('aside.saved')
    .getByText('Example — Mermaid diagram', { exact: true })
    .first()
    .click()
}

test('a diagram pins light while the app stays dark, and brings its own paper', async ({
  app,
  page
}) => {
  await useDarkTheme(app, page)

  await showPanel(page, 'snippets')

  const row = page.getByText('Example — Mermaid diagram', { exact: true })
  await row.hover()
  await page.getByRole('button', { name: 'View diagram' }).click()
  const viewer = page.locator('.viewer-backdrop')
  await expect(viewer.locator('.mermaid-diagram svg').first()).toBeVisible()

  // Auto on a dark app already agrees with the ground, so it asks for no paper.
  const host = viewer.locator('.mermaid-diagram .host')
  expect(await host.getAttribute('data-paper')).toBeNull()
  const darkInk = await settledInk(viewer)

  await themeButton(viewer, 'Light').click()
  await expect(host).toHaveAttribute('data-paper', 'light')
  await expect(host).toHaveCSS('background-color', PAPER_LIGHT)

  // Without the paper this is dark text on #0d1117.
  await expectInkToSettle(viewer, (ink) => ink < darkInk / 2)

  const colors = await host.evaluate((paper) => {
    const label = paper.querySelector('svg text')
    if (!label) throw new Error('the diagram has no label')
    return {
      ink: getComputedStyle(label).fill,
      paper: getComputedStyle(paper).backgroundColor
    }
  })
  expect(contrastBetween(colors.ink, colors.paper)).toBeGreaterThan(4.5)

  // It shares the toolbar row with the zoom controls, so its box matches theirs.
  const heights = await viewer
    .locator('.head .tbtn, .head .seg')
    .evaluateAll((controls) =>
      controls.map((control) => Math.round(control.getBoundingClientRect().height))
    )
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(2)

  await themeButton(viewer, 'Auto').click()
  await expect.poll(() => host.getAttribute('data-paper')).toBeNull()
  await expectInkToSettle(viewer, (ink) => ink > darkInk / 2)
})

// The control shows THIS diagram on the other ground; persisting it re-themed
// every later diagram. The stored setting stays the default each viewing starts from.
test('the editor preview theme does not outlive the editor', async () => {
  const profileDir = freshProfileDir()
  try {
    let app = await launchApp(profileDir)
    let page = await firstReadyPage(app)

    await openExample(page)
    const editor = page.getByRole('region', { name: 'Snippet', exact: true })
    const host = editor.locator('.mmd-preview .mermaid-diagram .host')
    await expect(editor.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()

    // The app is on Light here, so pinning Dark is the mismatch.
    expect(await host.getAttribute('data-paper')).toBeNull()
    await themeButton(editor, 'Dark').click()
    await expect(host).toHaveAttribute('data-paper', 'dark')
    await app.close()

    app = await launchApp(profileDir)
    page = await firstReadyPage(app)
    await openExample(page)
    const reopened = page.getByRole('region', { name: 'Snippet', exact: true })
    await expect(reopened.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()
    await expect
      .poll(() =>
        reopened.locator('.mmd-preview .mermaid-diagram .host').getAttribute('data-paper')
      )
      .toBeNull()
    await app.close()
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
  }
})

// The bug is a TRANSIENT: the paper flips before the diagram is redrawn for it,
// so only a continuous probe sees light ink on a white sheet.
test('the diagram never sits on a ground it was not drawn for', async ({ app, page }) => {
  await useDarkTheme(app, page)

  await openExample(page)
  const editor = page.getByRole('region', { name: 'Snippet', exact: true })
  const host = editor.locator('.mmd-preview .host')
  await expect(editor.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()
  expect(await host.getAttribute('data-paper')).toBeNull()
  await afterTwoFrames(page)

  const probe = await page.evaluateHandle(() => {
    const samples: InkSample[] = []
    const timer = window.setInterval(() => {
      const text = document.querySelector('.mmd-preview .host svg text')
      if (!text) return
      let ground = 'rgb(255, 255, 255)'
      for (let node = text.closest('.host'); node; node = node.parentElement) {
        const background = getComputedStyle(node).backgroundColor
        if (background && !background.includes('rgba(0, 0, 0, 0)')) {
          ground = background
          break
        }
      }
      samples.push({ ink: getComputedStyle(text).fill, ground })
    }, 8)
    return { samples, timer }
  })

  await themeButton(editor, 'Light').click()
  await expect(host).toHaveAttribute('data-paper', 'light')
  // Done once the diagram has been redrawn for the light paper: its latest ink reads on it.
  const latest = async (): Promise<number> => {
    const last = await probe.evaluate((running) => running.samples.at(-1) ?? null)
    return last === null ? 0 : contrastBetween(last.ink, last.ground)
  }
  await expect.poll(latest).toBeGreaterThan(3)

  const samples = await probe.evaluate((running) => {
    window.clearInterval(running.timer)
    return running.samples
  })
  const worst = Math.min(99, ...samples.map((sample) => contrastBetween(sample.ink, sample.ground)))
  // Mermaid's themes clear 4.5 on their own ground; near 1 means the other one.
  expect(worst).toBeGreaterThan(3)
})

// The 2.8 MB renderer chunk once cost ~400ms of stopped app on the first diagram.
test('the diagram renderer is ready before anything needs it', async ({ page }) => {
  expect(await page.locator('.mermaid-diagram').count()).toBe(0)

  await expect
    .poll(() => page.evaluate(() => performance.getEntriesByName('mermaid-ready').length), {
      timeout: 15000
    })
    .toBe(1)

  // The warm loaded it, not a render.
  expect(await page.locator('.mermaid-diagram').count()).toBe(0)
})

// A per-viewing choice: it once wrote the stored setting and re-themed every later diagram.
test('a diagram theme lasts for that viewer only, and does not persist', async ({ page }) => {
  const openViewer = async (): Promise<Locator> => {
    await showPanel(page, 'snippets')
    await page.getByText('Example — Mermaid diagram', { exact: true }).hover()
    await page.getByRole('button', { name: 'View diagram' }).click()
    const shown = page.locator('.viewer-backdrop')
    await expect(shown.locator('.mermaid-diagram svg').first()).toBeVisible()
    return shown
  }
  const isPressed = (scope: Locator, label: string): Promise<boolean> =>
    themeButton(scope, label).evaluate((button) => button.getAttribute('aria-pressed') === 'true')

  let viewer = await openViewer()
  expect(await isPressed(viewer, 'Auto'), 'a viewer opens on the default').toBe(true)

  // Dark, not Light: on the app's light ground a light pin asks for no paper.
  await themeButton(viewer, 'Dark').click()
  await expect(viewer.locator('.mermaid-diagram .host')).toHaveAttribute('data-paper', 'dark')
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()

  viewer = await openViewer()
  expect(await isPressed(viewer, 'Auto'), 'the pin must not outlive its viewer').toBe(true)
  expect(await viewer.locator('.mermaid-diagram .host').getAttribute('data-paper')).toBeNull()

  // storeLoad is a legacy window.api method the bridge's type does not name.
  const storedText = await page.evaluate(() => {
    const load: unknown = Reflect.get(window.api, 'storeLoad')
    const loaded: unknown =
      typeof load === 'function' ? Reflect.apply(load, window.api, ['settings']) : null
    return typeof loaded === 'string' ? loaded : '{}'
  })
  const stored: unknown = JSON.parse(storedText)
  const diagramTheme: unknown =
    typeof stored === 'object' && stored !== null ? Reflect.get(stored, 'diagramTheme') : undefined
  expect(diagramTheme ?? 'auto').toBe('auto')
})

// Mermaid bakes its palette into the SVG, so following the app means a redraw, not a re-tint.
test('an Auto diagram redraws when the app theme flips', async ({ app, page }) => {
  await useDarkTheme(app, page)

  await showPanel(page, 'snippets')

  await page.getByText('Example — Mermaid diagram', { exact: true }).hover()
  await page.getByRole('button', { name: 'View diagram' }).click()
  const viewer = page.locator('.viewer-backdrop')
  await expect(viewer.locator('.mermaid-diagram svg').first()).toBeVisible()

  const darkInk = await settledInk(viewer)
  expect(darkInk).toBeGreaterThan(128)

  // CmdOrCtrl+D is a main-process accelerator a DOM key press never reaches.
  await expect(() => clickAppMenuItem(app, 'Switch to Light Theme')).toPass()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await expectInkToSettle(viewer, (ink) => ink < 128)
  await expect
    .poll(() => viewer.locator('.mermaid-diagram .host').getAttribute('data-paper'))
    .toBeNull()
})

// The paper once sat on `.host` inside the panned `.transform`, so dragging slid
// it aside; the ground belongs to the clipping viewport.
test('a pinned diagram grounds the whole stage, not a box that pans away', async ({ page }) => {
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await showPanel(page, 'snippets')
  await page.getByText('Example — Mermaid diagram', { exact: true }).hover()
  await page.getByRole('button', { name: 'View diagram' }).click()
  const viewer = page.locator('.viewer-backdrop')
  await expect(viewer.locator('.mermaid-diagram svg').first()).toBeVisible()

  const stage = viewer.locator('.stage')
  await themeButton(viewer, 'Dark').click()
  await expect(viewer.locator('.mermaid-diagram .host')).toHaveAttribute('data-paper', 'dark')

  await expect(stage).toHaveCSS('background-color', PAPER_DARK)

  // Drag the diagram most of the way out, the way the bug was reported.
  const box = await boxOf(stage)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width, box.y + box.height, { steps: 10 })
  await page.mouse.up()

  const moved = await boxOf(viewer.locator('.transform'))
  expect(moved.x).toBeGreaterThan(box.x)
  await expect(stage).toHaveCSS('background-color', PAPER_DARK)
})
