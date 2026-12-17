import type { Page } from '@playwright/test'
import {
  enterPasteMode,
  expect,
  newSnippetButton,
  openMenu,
  openNewSnippet,
  showPanel,
  test
} from '../../../Support/fixtures.ts'
import { boxOf } from '../../../Support/boxOf.ts'
import { typeInEditor } from '../../../Support/monaco.ts'

// UI defects found by eye; each shipped once, so each fails if it comes back.

const fieldOf = (source: unknown, name: string): unknown =>
  typeof source === 'object' && source !== null ? Reflect.get(source, name) : undefined

function numberOf(source: unknown, name: string): number {
  const found = fieldOf(source, name)
  if (typeof found !== 'number') throw new Error(`${name} is not a number`)
  return found
}

function textOf(source: unknown, name: string): string {
  const found = fieldOf(source, name)
  if (typeof found !== 'string') throw new Error(`${name} is not a string`)
  return found
}

// An icon-only button once took its name from `title`; the name is aria-label, the tip data-tip.
test('icon buttons keep a descriptive name alongside the short tooltip', async ({ page }) => {
  await showPanel(page, 'snippets')
  const cases = [
    { tooltip: 'New', name: 'New snippet' },
    { tooltip: 'Snippet library actions', name: 'Snippet library actions' }
  ]
  for (const { tooltip, name } of cases) {
    const button = page.locator('[data-tour="sidebar"]').getByRole('button', { name, exact: true })
    await expect(button, `${name} should still be findable by name`).toBeVisible()
    await expect(button).toHaveAttribute('data-tip', tooltip)
  }
})

test('a tool panel copy button has a hover tooltip, not just an aria-label', async ({ page }) => {
  await showPanel(page, 'tools')
  await page.getByRole('button', { name: 'Search every tool' }).click()
  await page.keyboard.type('json')
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'JSON' })
  await dialog.getByLabel('JSON', { exact: true }).fill('{"a":1}')
  await expect(dialog.locator('.tjs-copy')).toHaveAttribute('data-tip', 'Copy')

  // It renders on hover, rather than relying on the OS to draw it.
  await dialog.locator('.tjs-copy').hover()
  await expect(page.locator('.tip-bubble')).toHaveText('Copy')
})

// The first section label is a pseudo-element; too small a margin clipped "Recent" against the search bar.
test('the palette section label has room above its first row', async ({ page }) => {
  await showPanel(page, 'tools')
  await page.getByRole('button', { name: 'Search every tool' }).click()
  await expect(page.locator('.cp')).toBeVisible()

  const room = await page
    .locator('.cp-row[data-section]')
    .first()
    .evaluate((element) => {
      const holder = element.closest('.cp-list')
      if (holder === null) throw new Error('the row sits in no palette list')
      const paletteTop = holder.getBoundingClientRect().top
      const labelHeight = Number.parseFloat(getComputedStyle(element, '::before').height) || 0
      return element.getBoundingClientRect().top - paletteTop - labelHeight
    })
  expect(room, 'the label would overlap the row above it').toBeGreaterThan(0)
})

// A native `title` is drawn by the OS: invisible to the app, unstyleable and slow.
test('hovering an icon button shows a visible tooltip', async ({ page }) => {
  await showPanel(page, 'snippets')
  const button = newSnippetButton(page)
  await button.hover()

  const tip = page.locator('.tip-bubble')
  await expect(tip).toBeVisible()
  await expect(tip).toHaveText('New')

  const box = await boxOf(tip)
  expect(box.width, 'the tooltip must have real size').toBeGreaterThan(0)

  // A bubble left inside the app tree is capped by a parent stacking context and never painted.
  const isEscaped = await tip.evaluate((element) => element.parentElement === document.body)
  expect(isEscaped, 'the tooltip must be teleported out of the app tree').toBe(true)
})

// The actions crowded the name at rest, delete was a bare ✕, and "kept" said nothing.
test('saved-diff actions stay out of the way until the row is hovered', async ({ page }) => {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('a')
  await page.getByPlaceholder('Paste or type the changed text').fill('b')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const save = page.getByRole('dialog', { name: 'Save diff' })
  await save.getByLabel('Name', { exact: true }).fill('Row spacing')
  await save.getByRole('button', { name: 'Save', exact: true }).click()

  const row = page.locator('li.diff', { hasText: 'Row spacing' })
  await expect(row).toBeVisible()

  // At rest the actions are hidden, so the name gets the width.
  await expect(row.getByRole('button', { name: 'Edit tags' })).toBeHidden()
  await expect(row).not.toContainText('kept')

  await row.hover()
  await expect(row.getByRole('button', { name: 'Edit tags' })).toBeVisible()
  await row.click({ button: 'right' })
  const deleteLine = page.getByRole('menuitem', { name: 'Delete…' })
  await expect(deleteLine).toBeVisible()
  // The trash icon, like every other delete in the app.
  await expect(deleteLine.locator('svg path').first()).toHaveAttribute('d', /M3 6h18|M19 6v14/)
  await page.keyboard.press('Escape')
})

// data-tip is the app's own tooltip; assistive tech never sees it.
test('every icon-only button carries an accessible name', async ({ page }) => {
  // Reach the ones that only exist once something is open.
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: /snippet/i }).first()
  await expect(editor).toBeVisible()

  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((button) => button.offsetParent !== null)
      .filter((button) => !button.innerText.trim() && !button.getAttribute('aria-label'))
      .map(
        (button) =>
          [button.className, button.getAttribute('data-tip') ?? ''].find((label) => label !== '') ??
          '(anonymous)'
      )
  )
  expect(unnamed).toEqual([])
})

// A control's painted surface and its ratio against the band behind it.
// Chromium resolves color-mix() to rgba() or color(srgb …) by version, so both.
const surfaceScript = (buttonSel: string, groundSel: string): string => `(() => {
  const parse = (s) => {
    const rgb = s.match(/^rgba?\\(([^)]+)\\)$/)
    if (rgb) {
      const p = rgb[1].split(/[\\s,/]+/).filter(Boolean).map(Number)
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }
    }
    const srgb = s.match(/^color\\(srgb ([^)]+)\\)$/)
    if (srgb) {
      const p = srgb[1].split(/[\\s/]+/).filter(Boolean).map(Number)
      return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 }
    }
    throw new Error('cannot parse colour: ' + s)
  }
  const over = (fg, bg) => [
    fg.r * fg.a + bg.r * (1 - fg.a),
    fg.g * fg.a + bg.g * (1 - fg.a),
    fg.b * fg.a + bg.b * (1 - fg.a)
  ]
  const chan = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
  const lum = ([r, g, b]) => 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b)
  const btn = document.querySelector(${JSON.stringify(buttonSel)})
  const ground = document.querySelector(${JSON.stringify(groundSel)})
  const bs = getComputedStyle(btn)
  const face = parse(bs.backgroundColor)
  const gc = parse(getComputedStyle(ground).backgroundColor)
  const painted = over(face, gc)
  const bare = [gc.r, gc.g, gc.b]
  const [hi, lo] = [lum(painted), lum(bare)].sort((a, b) => b - a)
  const fg = parse(bs.color)
  const shown = over({ ...fg, a: fg.a * Number(bs.opacity) }, { r: painted[0], g: painted[1], b: painted[2] })
  const [ih, il] = [lum(shown), lum(painted)].sort((a, b) => b - a)
  return {
    alpha: face.a,
    shadow: bs.boxShadow,
    contrast: (hi + 0.05) / (lo + 0.05),
    ink: (ih + 0.05) / (il + 0.05),
    color: bs.color,
    background: bs.backgroundColor
  }
})()`

interface Surface {
  readonly alpha: number
  readonly shadow: string
  readonly contrast: number
  readonly ink: number
  readonly color: string
  readonly background: string
}

async function surfaceOf(
  page: Page,
  buttonSelector: string,
  groundSelector: string
): Promise<Surface> {
  const read: unknown = await page.evaluate(surfaceScript(buttonSelector, groundSelector))
  return {
    alpha: numberOf(read, 'alpha'),
    shadow: textOf(read, 'shadow'),
    contrast: numberOf(read, 'contrast'),
    ink: numberOf(read, 'ink'),
    color: textOf(read, 'color'),
    background: textOf(read, 'background')
  }
}

// A comparison on screen: in paste mode alone every toolbar control is lit or off.
async function comparePasted(page: Page): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('a\nb')
  await page.getByPlaceholder('Paste or type the changed text').fill('a\nc')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.toolbar [data-action="toggle-paste"]')).toBeVisible()
  // A face still easing out reads as an interpolated oklab(), which no probe here parses.
  await page.waitForFunction(() => document.getAnimations().length === 0)
}

// A resting .btn is plain (#144): no plate and no lift until the pointer arrives.
test('a resting toolbar button is plain, and hover gives it a face', async ({ page }) => {
  await comparePasted(page)
  const selector = '.toolbar .btn:not(:disabled):not(.btn-primary):not(.active)'
  const rest = await surfaceOf(page, selector, '.topbar')
  expect(rest.alpha, `resting background was ${rest.background}`).toBe(0)
  expect(rest.shadow, 'a resting button is not lifted').toBe('none')
  expect(rest.ink, 'the label carries the affordance at rest').toBeGreaterThanOrEqual(4.5)

  await page.locator(selector).first().hover()
  await page.waitForTimeout(250)
  const hover = await surfaceOf(page, selector, '.topbar')
  expect(hover.contrast, 'hover must paint a face off the band').toBeGreaterThan(1.15)
})

// Plain at rest leaves ink as the only axis left, so disabled must move it.
test('a disabled toolbar button differs from a resting one by more than opacity', async ({
  page
}) => {
  await enterPasteMode(page)
  const capture = page.getByRole('button', { name: 'Capture' })
  await expect(capture).toBeDisabled()

  const rest = await surfaceOf(page, '.toolbar .btn:not(:disabled)', '.topbar')
  // Not the primary — a disabled Save keeps its accent fill on purpose.
  const off = await surfaceOf(page, '.toolbar .btn:disabled:not(.btn-primary)', '.topbar')

  expect(off.color, 'a disabled label is a different ink').not.toBe(rest.color)
  expect(off.ink, 'a disabled label reads weaker').toBeLessThan(rest.ink / 1.5)
  expect(off.shadow, 'a disabled button is flat').toBe('none')
})

// The toggle once bound an `active` class that no rule styled, so it had no on-state.
test('the paste-mode toggle shows an on-state', async ({ page }) => {
  await comparePasted(page)
  const toggle = '.toolbar [data-action="toggle-paste"]'
  const before = await surfaceOf(page, toggle, '.topbar')
  await page.locator(toggle).click()
  await expect(page.getByRole('button', { name: 'File mode' })).toBeVisible()
  // The pointer still hovers, and mid-transition the computed colour is an interpolated oklab().
  await page.mouse.move(0, 0)
  await page.waitForTimeout(250)

  const pressed = await surfaceOf(page, '.toolbar .btn.active', '.topbar')
  expect(
    pressed.contrast,
    'the pressed toggle must read differently from a resting button'
  ).toBeGreaterThan(before.contrast * 1.15)
})

// The primary's fill, keyline and label contrast, which the hover rewrite moved between them.
const PRIMARY = `(() => {
  const parse = (s) => {
    const rgb = s.match(/^rgba?\\(([^)]+)\\)$/)
    if (rgb) {
      const p = rgb[1].split(/[\\s,/]+/).filter(Boolean).map(Number)
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }
    }
    const srgb = s.match(/^color\\(srgb ([^)]+)\\)$/)
    if (srgb) {
      const p = srgb[1].split(/[\\s/]+/).filter(Boolean).map(Number)
      return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 }
    }
    throw new Error('cannot parse colour: ' + s)
  }
  const chan = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
  const lum = (c) => 0.2126 * chan(c.r) + 0.7152 * chan(c.g) + 0.0722 * chan(c.b)
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }
  const el = document.querySelector('[data-tour="snippet-save"]')
  const cs = getComputedStyle(el)
  const fill = parse(cs.backgroundColor)
  return {
    fill: cs.backgroundColor,
    edge: cs.borderTopColor,
    edgeVsFill: ratio(parse(cs.borderTopColor), fill),
    labelVsFill: ratio(parse(cs.color), fill)
  }
})()`

interface PrimaryPaint {
  readonly fill: string
  readonly edge: string
  readonly edgeVsFill: number
  readonly labelVsFill: number
}

async function primaryPaintOf(page: Page): Promise<PrimaryPaint> {
  const read: unknown = await page.evaluate(PRIMARY)
  return {
    fill: textOf(read, 'fill'),
    edge: textOf(read, 'edge'),
    edgeVsFill: numberOf(read, 'edgeVsFill'),
    labelVsFill: numberOf(read, 'labelVsFill')
  }
}

// The hover once mixed the fill toward the label printed on it (2.39 on dark), so the keyline carries the change.
test('hovering the primary button moves its keyline, not its fill', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Primary hover')
  await typeInEditor(editor, 'body')
  const cta = page.locator('[data-tour="snippet-save"]')
  await expect(cta).toBeEnabled()

  await page.mouse.move(0, 0)
  const rest = await primaryPaintOf(page)
  expect(rest.labelVsFill, 'a resting primary must be readable').toBeGreaterThanOrEqual(4.5)

  await cta.hover()
  // Mid-transition the computed colour is an interpolated oklab(), as for the paste-mode toggle.
  await page.waitForTimeout(250)
  const hover = await primaryPaintOf(page)

  expect(hover.fill, 'the fill must not move on hover').toBe(rest.fill)
  expect(hover.labelVsFill, 'so the label keeps exactly its resting contrast').toBeCloseTo(
    rest.labelVsFill,
    2
  )
  expect(hover.edge, 'the keyline is what changes').not.toBe(rest.edge)
  // The neutral .btn's own hover step (1.16 at worst): a primary moves at least as visibly.
  expect(hover.edgeVsFill, `keyline ${hover.edge} on fill ${hover.fill}`).toBeGreaterThan(1.16)
})

test('a hovered button is a soft wash with no coloured ring', async ({ page }) => {
  await openMenu(page, 'Tools', 'Encode', 'Base64')
  const dialog = page.getByRole('dialog', { name: 'Base64' })
  await dialog.getByLabel('Base64 input').fill('Diff Bro')
  const save = dialog.getByRole('button', { name: 'Save as snippet' })
  await save.hover()
  const face = (): Promise<string> =>
    save.evaluate((element) => getComputedStyle(element).backgroundColor)
  await expect.poll(face).toMatch(/\/ 0\.1\)$/)
  await expect(save).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)')

  await page.evaluate(() => {
    document.documentElement.dataset['theme'] = 'contrast'
  })
  await expect(save, "a hard edge is contrast's contract").not.toHaveCSS(
    'border-top-color',
    'rgba(0, 0, 0, 0)'
  )
})
