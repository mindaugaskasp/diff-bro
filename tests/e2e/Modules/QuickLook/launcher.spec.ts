import type { ElectronApplication, Locator, Page } from '@playwright/test'
import {
  docActions,
  expect,
  openNewSnippet,
  showPanel,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'
import { typeInEditor } from '../../Support/monaco.ts'

skipUnlessWindowsMayShow('summons Quick Look')

// Global shortcuts and OS focus are unreliable under Xvfb, so the launcher is summoned
// through the IPC the menu uses; Playwright reads its page, not the transparent OS window.
const EXAMPLE = 'Example — Mermaid diagram'
// Not its v2, whose name starts the same.
const EXAMPLE_ROW = /Example — Mermaid diagram(?!, v2)/

async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql-input')).toBeVisible()
  return launcher
}

// A compact summons shows the field alone; the down arrow brings out the shelf.
async function showShelf(launcher: Page): Promise<void> {
  await expect(launcher.locator('.ql')).toHaveAttribute('data-size', 'bare')
  await launcher.locator('.ql-input').press('ArrowDown')
  await expect(launcher.locator('.ql')).toHaveAttribute('data-size', 'full')
}

// The launcher is a separate Pinia, so the example must persist before it re-reads the library.
async function seededReady(page: Page): Promise<void> {
  await expect(page.getByText(EXAMPLE, { exact: true })).toBeVisible()
}

// The seeded examples are mermaid and claude, which open in the main window.
async function saveJsonSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await editor
    .locator('.editor-status')
    .getByRole('combobox', { name: 'Syntax' })
    .selectOption('json')
  await typeInEditor(editor, '{ "keep": true, "count": 42 }')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await page.keyboard.press('Escape')
}

test('a result row has a type icon, no kind label, and the footer names what Enter does', async ({
  app,
  page
}) => {
  await seededReady(page)
  const launcher = await summon(app, page)
  await launcher.locator('.ql-input').fill('Mermaid')

  const row = launcher.locator('.ql-res.sel', { hasText: EXAMPLE_ROW })
  await expect(row.locator('.glyph-well[data-hue="snippet"] .app-icon')).toBeVisible()
  await expect(row).not.toContainText(/snippet/i)
  await expect(row.locator('.ql-badge[data-badge="external-link"]')).toBeVisible()
  await expect(launcher.locator('.ql-foot-hint').first()).toHaveText(/↵\s*Open in Diff Bro/)
})

test('the footer names the selection and lists only the keys that work on it', async ({
  app,
  page
}) => {
  await seededReady(page)
  await saveJsonSnippet(page, 'Footer probe')
  const launcher = await summon(app, page)
  const footer = launcher.locator('.ql-foot')
  await expect(footer).toBeHidden()

  await launcher.locator('.ql-input').fill('Footer probe')
  await expect(launcher.locator('.ql-foot-crumb')).toHaveText('Snippet · JSON')
  await expect(launcher.locator('.ql-foot-hint')).toHaveText([/Edit/, /Copy/, /Open in Diff Bro/])

  await launcher.locator('.ql-input').fill('json')
  await expect(launcher.locator('.ql-foot-crumb')).toHaveText('Tool · Format')
  await expect(launcher.locator('.ql-foot-hint')).toHaveText([/Open/])

  await launcher.locator('.ql-input').fill('Footer probe')
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.ql-compose .ql-foot-hint')).toHaveText([
    /Save/,
    /Open in Diff Bro/
  ])
})

test('pinned snippets lead under their label, and typing takes the labels away', async ({
  app,
  page
}) => {
  await seededReady(page)
  await showPanel(page, 'snippets')
  const row = page.locator('.snippets-section .row', { hasText: 'Mermaid diagram, v2' }).first()
  await row.hover()
  await row.getByRole('button', { name: 'Favorite (pin to top)' }).click()

  const launcher = await summon(app, page)
  await showShelf(launcher)
  const entries = launcher.locator('.ql-results > li')
  await expect(entries.nth(0)).toHaveClass(/ql-label/)
  await expect(entries.nth(0)).toHaveText('Pinned')
  await expect(entries.nth(1)).toContainText('Mermaid diagram, v2')
  await expect(entries.nth(1)).toHaveClass(/sel/)
  await expect(launcher.locator('.ql-label', { hasText: 'Recently edited' })).toBeVisible()

  await launcher.keyboard.press('ArrowDown')
  await expect(launcher.locator('.ql-res.sel')).toHaveCount(1)
  await expect(launcher.locator('.ql-label.sel')).toHaveCount(0)

  await launcher.locator('.ql-input').fill('Mermaid')
  await expect(launcher.locator('.ql-label')).toHaveCount(0)
})

test('a tool used in the main window is listed by name, above All tools', async ({ app, page }) => {
  await seededReady(page)
  await showPanel(page, 'tools')
  await page.locator('.tt-tile', { hasText: 'Base64' }).first().click()
  await page.keyboard.press('Escape')

  const launcher = await summon(app, page)
  await showShelf(launcher)
  await expect(launcher.locator('.ql-label', { hasText: 'Recent tools' })).toBeVisible()
  const recent = launcher.locator('.ql-res', { hasText: 'Base64' })
  await expect(recent).toHaveCount(1)
  await expect(launcher.locator('.ql-res.section')).toContainText('All tools')

  await recent.click()
  await expect(launcher.locator('.ql-results')).toBeHidden()
})

const isLauncherVisible = (app: ElectronApplication): Promise<boolean> =>
  app.evaluate(({ BrowserWindow }) => {
    const shown = BrowserWindow.getAllWindows().find((candidate) =>
      candidate.webContents.getURL().includes('quicklook')
    )
    if (!shown) throw new Error('no launcher window')
    return shown.isVisible()
  })

interface LauncherFrame {
  readonly isClosing: boolean
  readonly opacity: number
}

function launcherFrameOf(frame: unknown): LauncherFrame {
  const field = (name: string): unknown =>
    typeof frame === 'object' && frame !== null ? Reflect.get(frame, name) : undefined
  const isClosing = field('closing')
  const opacity = field('opacity')
  if (typeof isClosing !== 'boolean' || typeof opacity !== 'number') {
    throw new Error('no launcher frame was recorded')
  }
  return { isClosing, opacity }
}

// Windows re-presents a hidden window's last frame on the next show, so a card
// still drawn when the shortcut hides it flashes up stale.
test('the shortcut fades the card out before the window hides', async ({ app, page }) => {
  await summon(app, page)
  await app.evaluate(({ BrowserWindow }) => {
    const shown = BrowserWindow.getAllWindows().find((candidate) =>
      candidate.webContents.getURL().includes('quicklook')
    )
    if (!shown) throw new Error('no launcher window')
    const hide = shown.hide.bind(shown)
    shown.hide = (): void => {
      void shown.webContents
        .executeJavaScript(
          `(() => {
        const card = document.querySelector('.ql')
        return { closing: card.classList.contains('closing'), opacity: Number(getComputedStyle(card).opacity) }
      })()`
        )
        .then((frame: unknown) => {
          Reflect.set(globalThis, 'lastLauncherFrame', frame)
          hide()
        })
    }
  })

  await page.evaluate(() => window.api.quickLookToggle())

  await expect
    .poll(() =>
      app.evaluate((): unknown => {
        const frame: unknown = Reflect.get(globalThis, 'lastLauncherFrame')
        return frame ?? null
      })
    )
    .not.toBeNull()
  const frame = launcherFrameOf(
    await app.evaluate((): unknown => Reflect.get(globalThis, 'lastLauncherFrame'))
  )
  expect(frame.isClosing).toBe(true)
  expect(frame.opacity).toBeLessThan(0.05)
})

function launcherPageOf(app: ElectronApplication): Page {
  const launcher = app.windows().find((shown) => shown.url().includes('quicklook'))
  if (!launcher) throw new Error('no launcher page')
  return launcher
}

// The card keeps its fade until the next summon, which has to bring it back.
test('the card is drawn again on the next summon', async ({ app, page }) => {
  await summon(app, page)
  await page.evaluate(() => window.api.quickLookToggle())
  const launcher = launcherPageOf(app)
  await expect(launcher.locator('.ql')).toHaveClass(/closing/)
  await expect.poll(() => isLauncherVisible(app)).toBe(false)

  await page.evaluate(() => window.api.quickLookToggle())
  await expect(launcher.locator('.ql')).not.toHaveClass(/closing/)
})

test('a summon that keeps an open tool still draws the card', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-input').fill('epoch')
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.qc')).toBeVisible()

  await page.evaluate(() => window.api.quickLookToggle())
  await expect(launcher.locator('.ql')).toHaveClass(/closing/)
  await expect.poll(() => isLauncherVisible(app)).toBe(false)
  await page.evaluate(() => window.api.quickLookToggle())
  await expect(launcher.locator('.qc')).toBeVisible()
  await expect(launcher.locator('.ql')).not.toHaveClass(/closing/)
})

test('summons the launcher with the seeded snippet', async ({ app, page }) => {
  await seededReady(page)
  const launcher = await summon(app, page)

  // Filtered, so the auto-selected top result is independent of what else is seeded.
  await launcher.locator('.ql-input').fill('Mermaid')
  await expect(launcher.locator('.ql-res.sel', { hasText: EXAMPLE_ROW })).toBeVisible()
  await expect(launcher.locator('.ql-preview')).toHaveCount(0)
})

// The launcher cannot carry Monaco, so it tokenizes with Prism into the shared --syn-* roles.
test('paints the editor sheet with the syntax roles it tokenizes', async ({ app, page }) => {
  await seededReady(page)
  await saveJsonSnippet(page, 'Highlight probe')

  const launcher = await summon(app, page)
  await launcher.locator('.ql-input').fill('Highlight probe')
  await launcher.keyboard.press('Enter')
  const roled = launcher.locator('.ql-compose-hl [class*="syn-"]').first()
  await expect(roled).toBeVisible()
  const [ink, plain] = await Promise.all([
    roled.evaluate((run) => getComputedStyle(run).color),
    launcher.locator('.ql-compose-hl').evaluate((overlay) => getComputedStyle(overlay).color)
  ])
  expect(ink).not.toBe(plain)
})

test('Enter opens a snippet in the sheet, and the ← button goes back', async ({ app, page }) => {
  await seededReady(page)
  await saveJsonSnippet(page, 'Sheet probe')
  const launcher = await summon(app, page)

  await launcher.locator('.ql-input').fill('Sheet probe')
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-compose-name')).toHaveValue('Sheet probe')

  await launcher.locator('.ql-compose-back').click()
  await expect(launcher.locator('.ql-compose')).toBeHidden()
  await expect(launcher.locator('.ql-input')).toHaveValue('Sheet probe')
})

const isLauncherShown = (app: ElectronApplication): Promise<boolean> =>
  app.evaluate(({ BrowserWindow }) => {
    const shown = BrowserWindow.getAllWindows().find((candidate) =>
      candidate.webContents.getURL().includes('quicklook')
    )
    return shown ? shown.isVisible() : false
  })

test('copying names the snippet in the footer, ticks its row, then closes', async ({
  app,
  page
}) => {
  await seededReady(page)
  const launcher = await summon(app, page)

  await launcher.locator('.ql-input').fill('Mermaid')
  await expect(launcher.locator('.ql-res.sel', { hasText: EXAMPLE_ROW })).toBeVisible()
  await launcher.keyboard.press('Control+c')

  await expect(launcher.locator('.ql-foot-crumb')).toContainText(`Copied ${EXAMPLE}`)
  await expect(launcher.locator('.ql-res.copied .ql-mark .app-icon')).toBeVisible()

  await expect.poll(() => clipboardText(app)).toContain('flowchart')

  await expect.poll(() => isLauncherShown(app), { timeout: 6000 }).toBe(false)
})

test('Escape closes the launcher from the sheet; ← never closes it', async ({ app, page }) => {
  const launcher = await summon(app, page)
  const isHidden = (): Promise<boolean> =>
    app.evaluate(({ BrowserWindow }) => {
      const shown = BrowserWindow.getAllWindows().find((candidate) =>
        candidate.webContents.getURL().includes('quicklook')
      )
      return shown ? !shown.isVisible() : true
    })

  await launcher.locator('.ql-input').fill('me')
  for (let press = 0; press < 4; press++) await launcher.keyboard.press('ArrowLeft')
  await expect.poll(isHidden, { timeout: 2000 }).toBe(false)

  await launcher.locator('.ql-add').click()
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await launcher.keyboard.press('Escape')
  await expect.poll(isHidden, { timeout: 6000 }).toBe(true)
})

test('the + button creates a plaintext snippet under a sentence-cased name', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-add').click()
  await expect(launcher.locator('.ql-compose')).toBeVisible()

  await launcher.locator('.ql-compose-name').fill('deploy checklist')
  await launcher.locator('.ql-compose-text').fill('1. build\n2. ship')
  await launcher.locator('.ql-compose .btn-primary').click()

  await expect(launcher.locator('.ql-compose')).toBeHidden()
  await launcher.locator('.ql-input').fill('Deploy')
  await expect(launcher.locator('.ql-res', { hasText: 'Deploy checklist' })).toBeVisible()

  // Reopened from the vault, not just the in-memory list.
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.ql-compose-text')).toHaveValue('1. build\n2. ship')
})

test('the sheet grows the compact field to the whole card, and Back keeps it whole', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  const windowBounds = (): Promise<Electron.Rectangle> =>
    app.evaluate(({ BrowserWindow }) => {
      const shown = BrowserWindow.getAllWindows().find((candidate) =>
        candidate.webContents.getURL().includes('quicklook')
      )
      if (!shown) throw new Error('no launcher window')
      return shown.getBounds()
    })
  const cardHeight = (): Promise<number> =>
    launcher.locator('.ql').evaluate((card) => card.getBoundingClientRect().height)
  await expect(launcher.locator('.ql')).toHaveAttribute('data-size', 'bare')
  const compact = await cardHeight()

  await launcher.locator('.ql-add').click()
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-search')).toBeHidden()
  await expect(launcher.locator('.ql')).toHaveAttribute('data-size', 'full')
  await expect.poll(() => cardHeight()).toBeGreaterThan(compact)
  const whole = await windowBounds()

  await launcher.locator('.ql-compose-back').click()
  await expect(launcher.locator('.ql-results')).toBeVisible()
  await expect(launcher.locator('.ql')).toHaveAttribute('data-size', 'full')
  expect(await windowBounds()).toEqual(whole)
})

test('the launcher card is lifted: a rim and a short shadow', async ({ app, page }) => {
  const launcher = await summon(app, page)
  const card = await launcher.locator('.ql').evaluate((element) => {
    const style = getComputedStyle(element)
    return { border: style.borderTopWidth, shadow: style.boxShadow }
  })
  expect(card.border).toBe('1px')
  expect(card.shadow).not.toBe('none')
})

const appRegion = (locator: Locator): Promise<string> =>
  locator.evaluate((element) => getComputedStyle(element).getPropertyValue('-webkit-app-region'))

// The widest run of a band a pointer can grab: every no-drag control punches a hole in it.
const widestGrab = (locator: Locator): Promise<number> =>
  locator.evaluate((band) => {
    const box = band.getBoundingClientRect()
    const holes = [...band.querySelectorAll('*')]
      .filter(
        (element) => getComputedStyle(element).getPropertyValue('-webkit-app-region') === 'no-drag'
      )
      .map((element) => element.getBoundingClientRect())
      .toSorted((left, right) => left.left - right.left)
    let widest = 0
    let cursor = box.left
    for (const hole of [...holes, { left: box.right, right: box.right }]) {
      widest = Math.max(widest, hole.left - cursor)
      cursor = Math.max(cursor, hole.right)
    }
    return Math.round(widest)
  })

interface LauncherState {
  readonly isMovable: boolean
  readonly isVisible: boolean
  readonly x: number
}

const launcherState = (app: ElectronApplication): Promise<LauncherState> =>
  app.evaluate(({ BrowserWindow }) => {
    const shown = BrowserWindow.getAllWindows().find((candidate) =>
      candidate.webContents.getURL().includes('quicklook')
    )
    if (!shown) throw new Error('no launcher window')
    return { isMovable: shown.isMovable(), isVisible: shown.isVisible(), x: shown.getBounds().x }
  })

const moveLauncherBy = (app: ElectronApplication, offset: number): Promise<void> =>
  app.evaluate(({ BrowserWindow }, shift) => {
    const shown = BrowserWindow.getAllWindows().find((candidate) =>
      candidate.webContents.getURL().includes('quicklook')
    )
    if (!shown) throw new Error('no launcher window')
    const bounds = shown.getBounds()
    shown.setPosition(bounds.x + shift, bounds.y)
  }, offset)

const blurLauncher = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ BrowserWindow }) => {
    const shown = BrowserWindow.getAllWindows().find((candidate) =>
      candidate.webContents.getURL().includes('quicklook')
    )
    if (!shown) throw new Error('no launcher window')
    shown.emit('blur')
  })

// Frameless, so only a drag band moves it, which needs `movable` on the window as
// well as the CSS; and a drag band deadens every control in it that does not opt out.
test('the launcher moves by its chrome bands without deadening their controls', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)

  expect(
    (await launcherState(app)).isMovable,
    'a drag band cannot move a window the OS refuses to move'
  ).toBe(true)

  expect(await appRegion(launcher.locator('.ql-search'))).toBe('drag')
  expect(await appRegion(launcher.locator('.ql-input'))).toBe('no-drag')
  expect(await appRegion(launcher.locator('.ql-add'))).toBe('no-drag')

  await launcher.locator('.ql-input').fill('Dragged')
  await expect(launcher.locator('.ql-input')).toHaveValue('Dragged')
  await launcher.locator('.ql-add').click()
  await expect(launcher.locator('.ql-compose')).toBeVisible()

  expect(await appRegion(launcher.locator('.ql-compose-head'))).toBe('drag')
  expect(await appRegion(launcher.locator('.ql-compose-foot'))).toBe('drag')
  expect(await appRegion(launcher.locator('.ql-compose-lang'))).toBe('no-drag')
  // The footer carries only the language, so it is the handle always there while writing.
  expect(await widestGrab(launcher.locator('.ql-compose-foot'))).toBeGreaterThan(400)
  await launcher.locator('.ql-compose-lang').selectOption('sql')
  await expect(launcher.locator('.ql-compose-lang')).toHaveValue('sql')

  // Blur is emitted: a hidden window on a virtual display does not hand focus over on demand.
  const before = (await launcherState(app)).x
  await moveLauncherBy(app, 40)
  expect((await launcherState(app)).x).toBe(before + 40)
  await blurLauncher(app)
  await expect.poll(async () => (await launcherState(app)).isVisible, { timeout: 6000 }).toBe(false)
})

test('the search box is gone whenever a panel or the sheet owns the launcher', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  const input = launcher.locator('.ql-input')

  await input.fill('epoch')
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.qc')).toBeVisible()
  await expect(input).toBeHidden()
  await launcher.locator('.qc-back').click()
  await expect(input).toBeVisible()

  await launcher.locator('.ql-add').click()
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(input).toBeHidden()
  await launcher.locator('.ql-compose-back').click()
  await expect(input).toBeVisible()
})

test('an unnamed snippet can be created and then edited in place', async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.locator('.ql-add').click()
  // The name is optional, so typing starts in the body.
  await expect(launcher.locator('.ql-compose-text')).toBeFocused()
  await launcher.locator('.ql-compose-text').fill('token=abc123')
  await launcher.locator('.ql-compose .btn-primary').click()
  await expect(launcher.locator('.ql-compose')).toBeHidden()

  const row = launcher.locator('.ql-res', { hasText: 'Untitled' }).first()
  await expect(row).toBeVisible()
  await expect(row).toContainText(/Untitled \d{4}-\d{2}-\d{2} \d{2}:\d{2}/)
  await launcher.locator('.ql-input').fill('Untitled')
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-compose-name')).toHaveValue(/Untitled/)
  await expect(launcher.locator('.ql-compose-text')).toHaveValue('token=abc123')

  await launcher.locator('.ql-compose-name').fill('auth token')
  await launcher.locator('.ql-compose .btn-primary').click()
  await expect(launcher.locator('.ql-compose')).toBeHidden()

  // Counted on the whole shelf with the library unfolded, so the search cannot flatter it.
  await launcher.locator('.ql-input').fill('')
  await showShelf(launcher)
  const library = launcher.locator('.ql-res.section', { hasText: 'Library' })
  if ((await library.count()) > 0) await library.click()
  await expect(launcher.locator('.ql-res', { hasText: 'Auth token' })).toHaveCount(1)
  await expect(launcher.locator('.ql-res', { hasText: 'Untitled' })).toHaveCount(0)
})

function watchPanelEnter(): void {
  const stash = '__eased'
  Reflect.set(window, stash, null)
  const sample = (node: Node): void => {
    const eased: unknown = Reflect.get(window, stash)
    if (
      (eased === null || eased === '') &&
      node instanceof Element &&
      node.classList.contains('qc') &&
      node.classList.contains('ql-panel-enter-active')
    ) {
      Reflect.set(window, stash, getComputedStyle(node).transitionProperty)
    }
  }
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach(sample)
      if (record.type === 'attributes') sample(record.target)
    }
  })
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class']
  })
}

// Sampled the moment Vue applies the enter class: it is removed on transitionend, and
// under Xvfb the uncomposited launcher may never fire the rAF that runs the transition.
test('choosing a tool eases its panel in rather than cutting to it', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-input').fill('epoch')

  await launcher.evaluate(watchPanelEnter)

  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.qc')).toBeVisible()

  await expect
    .poll(() =>
      launcher.evaluate((): string | null => {
        const eased: unknown = Reflect.get(window, '__eased')
        return typeof eased === 'string' ? eased : null
      })
    )
    .toMatch(/opacity|transform/)
})

// Tools sits after the snippets since #276, so the header is walked to.
async function selectToolsHeader(launcher: Page): Promise<void> {
  const header = launcher.locator('.ql-res.section.sel')
  for (let step = 0; step < 30 && (await header.count()) === 0; step++) {
    await launcher.keyboard.press('ArrowDown')
  }
  await expect(header).toContainText('Tools')
}

// The selection used to walk off-screen at the fold.
test('arrowing down scrolls the results list to keep the selection visible', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  await showShelf(launcher)
  const results = launcher.locator('.ql-results')
  const before = await results.evaluate((element) => element.scrollTop)

  await selectToolsHeader(launcher)
  await launcher.keyboard.press('ArrowRight')
  for (let press = 0; press < 12; press++) await launcher.keyboard.press('ArrowDown')

  await expect
    .poll(async () => {
      const found = await results.elementHandle()
      const { scrollTop, scrollHeight, clientHeight } = await found.evaluate((element) => ({
        scrollTop: element.scrollTop,
        scrollHeight: element.scrollHeight,
        clientHeight: element.clientHeight
      }))
      return scrollHeight > clientHeight ? scrollTop : -1
    })
    .toBeGreaterThan(before)
})

// onKeydown is bound to the search box, so a control that keeps focus after a click kills the arrows.
test('arrow keys still work after clicking a launcher button', async ({ app, page }) => {
  await seededReady(page)
  const launcher = await summon(app, page)
  await launcher.locator('.ql-input').fill('epoch')
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.qc')).toBeVisible()

  await launcher.locator('.qc-back').click()
  await launcher.locator('.ql-input').fill('Example')
  await expect(launcher.locator('.ql-res').nth(1)).toBeVisible()
  const selectedName = (): Promise<string> => launcher.locator('.ql-res.sel').first().innerText()
  const before = await selectedName()
  await launcher.keyboard.press('ArrowDown')

  await expect
    .poll(selectedName, { message: 'ArrowDown after a button click must still move the selection' })
    .not.toBe(before)
})
