import {
  test,
  expect,
  launchApp,
  freshUserDataDir,
  firstReadyPage,
  openNewSnippet,
  docActions
} from './fixtures.mjs'

// A colour the reader picks, painted across the whole row. It is decoration —
// nothing filters, searches or sorts by it — so what has to hold is that it
// SHOWS, that it stays readable on every ground, and that it never eats a state
// the row already had. Only a launched app resolves `oklch(from …)` and
// `color-mix`, so the contrast claims are measured here rather than asserted
// against a stylesheet.

const row = (page, name) => page.locator('.snippets-section .row', { hasText: name }).first()
const menu = (page) => page.locator('.rcm')

async function seedSnippet(page, name) {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await editor.locator('.editor').click()
  await page.keyboard.type('seeded body')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

const openMenu = async (page, name) => {
  await row(page, name).click({ button: 'right' })
  await expect(menu(page)).toBeVisible()
}

const pick = async (page, color) => {
  await menu(page).locator(`[data-color="${color}"]`).click()
  await expect(menu(page)).toHaveCount(0)
}

// WCAG contrast between the row's own ink and the ground it actually paints,
// read off the live DOM — the wash is a color-mix over the panel, so nothing
// short of a real render knows what it resolves to.
const contrastOfName = (page, name) =>
  row(page, name).evaluate((el) => {
    const lum = (c) => {
      const [r, g, b] = c
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map((v) => {
          const x = Number(v) / 255
          return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
        })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    // The row's background is a mix over the panel; walk up for the ground it
    // lands on so the ratio is what the eye actually gets.
    const ground = (node) => {
      for (let el = node; el; el = el.parentElement) {
        const bg = getComputedStyle(el).backgroundColor
        const alpha = Number(bg.match(/[\d.]+/g)?.[3] ?? 1)
        if (alpha === 1) return bg
      }
      return 'rgb(255, 255, 255)'
    }
    const paint = (over, under) => {
      const a = over.match(/[\d.]+/g).map(Number)
      const b = under.match(/[\d.]+/g).map(Number)
      const alpha = a[3] ?? 1
      return `rgb(${[0, 1, 2].map((i) => a[i] * alpha + b[i] * (1 - alpha)).join(',')})`
    }
    const ink = getComputedStyle(el.querySelector('.nm')).color
    const bg = paint(getComputedStyle(el).backgroundColor, ground(el.parentElement))
    const [hi, lo] = [lum(ink), lum(bg)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  })

test('right-click paints the row, and the menu remembers what it is', async ({ page }) => {
  test.setTimeout(120_000)
  await seedSnippet(page, 'Deploy rollback')

  // No colour to start with, so nothing about the row says there could be one.
  await expect(row(page, 'Deploy rollback')).not.toHaveAttribute('data-color', /./)

  await openMenu(page, 'Deploy rollback')
  await pick(page, 'blue')
  await expect(row(page, 'Deploy rollback')).toHaveAttribute('data-color', 'blue')

  // The wash is painted, and it is not the panel.
  const wash = await row(page, 'Deploy rollback').evaluate(
    (el) => getComputedStyle(el).backgroundColor
  )
  expect(wash).not.toMatch(/rgba\(0, 0, 0, 0\)/)

  // Reopening lands on what the row already is — a menu that opens on someone
  // else's answer recolours by accident.
  await openMenu(page, 'Deploy rollback')
  await expect(menu(page).locator('[data-color="blue"]')).toHaveAttribute('aria-checked', 'true')
  await expect(menu(page).locator('[data-color="none"]')).toHaveAttribute('aria-checked', 'false')
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(row(page, 'Deploy rollback')).toHaveAttribute('data-color', 'blue')
})

test('None takes it off again', async ({ page }) => {
  test.setTimeout(120_000)
  await seedSnippet(page, 'Standup notes')
  await openMenu(page, 'Standup notes')
  await pick(page, 'rose')
  await expect(row(page, 'Standup notes')).toHaveAttribute('data-color', 'rose')

  await openMenu(page, 'Standup notes')
  await pick(page, 'none')
  await expect(row(page, 'Standup notes')).not.toHaveAttribute('data-color', /./)
})

test('picking the colour a row already has takes it off', async ({ page }) => {
  test.setTimeout(120_000)
  await seedSnippet(page, 'Release checklist')
  await openMenu(page, 'Release checklist')
  await pick(page, 'green')
  await expect(row(page, 'Release checklist')).toHaveAttribute('data-color', 'green')

  await openMenu(page, 'Release checklist')
  await pick(page, 'green')
  await expect(row(page, 'Release checklist')).not.toHaveAttribute('data-color', /./)
})

test('the keyboard drives the menu without the pointer', async ({ page }) => {
  test.setTimeout(120_000)
  await seedSnippet(page, 'Kafka lag query')
  await openMenu(page, 'Kafka lag query')

  // Opens on None (no colour yet); Home is the first colour, → steps on.
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(menu(page)).toHaveCount(0)
  await expect(row(page, 'Kafka lag query')).toHaveAttribute('data-color', 'amber')
})

// The claim the design rests on: the name stays readable on the wash. Measured
// on a light ground and on a dark one, for every colour in the palette.
test('every colour keeps the name above the reading floor, light and dark', async ({ page }) => {
  test.setTimeout(180_000)
  await seedSnippet(page, 'Contrast probe')
  const was = await page.evaluate(() => document.documentElement.dataset.theme)

  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
    for (const colour of ['rose', 'amber', 'green', 'teal', 'blue', 'violet']) {
      await openMenu(page, 'Contrast probe')
      await pick(page, colour)
      const ratio = await contrastOfName(page, 'Contrast probe')
      expect(ratio, `${colour} on ${theme}`).toBeGreaterThanOrEqual(4.5)
    }
  }
  // Put back exactly what was there, rather than toggling to whatever is next.
  await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), was)
})

test('the launcher shows the colour, and it survives a relaunch', async () => {
  test.setTimeout(120_000)
  const dir = freshUserDataDir()
  let app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await seedSnippet(page, 'Deploy rollback')
    await openMenu(page, 'Deploy rollback')
    await pick(page, 'violet')
  } finally {
    await app.close()
  }

  app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await expect(row(page, 'Deploy rollback')).toHaveAttribute('data-color', 'violet')

    const [ql] = await Promise.all([
      app.waitForEvent('window'),
      page.evaluate(() => window.api.quickLookToggle())
    ])
    await ql.waitForLoadState('domcontentloaded')
    await ql.locator('.ql-input').fill('Deploy rollback')
    // Not the create row, which a `hasText` match picks up as well.
    const result = ql.locator('.ql-res:not(.ql-res-create)', { hasText: 'Deploy rollback' })
    await expect(result).toHaveAttribute('data-color', 'violet')
    // Selected AND coloured: the accent keyline returns, the colour stays.
    await expect(result).toHaveClass(/sel/)
    const shown = await result.evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(shown).not.toMatch(/rgba\(0, 0, 0, 0\)/)
  } finally {
    await app.close()
  }
})

// The strip is opaque (it covers the name's tail), so it has to render the
// same colour the hovered row composes over its ground, not a neutral grey.
// Read off rendered pixels: computed styles cannot show how an out-of-gamut
// ink clamps when it is composited.
test('a hovered coloured row paints its actions on the same colour as the row', async ({
  page
}) => {
  await seedSnippet(page, 'Even hover')
  await openMenu(page, 'Even hover')
  await pick(page, 'blue')
  const target = row(page, 'Even hover')
  await target.hover()
  const acts = target.locator('.rowacts')
  await expect(acts).toBeVisible()
  const rowBox = await target.boundingBox()
  const actsBox = await acts.boundingBox()
  const png = await page.screenshot({ clip: rowBox })
  const [rowPx, actsPx] = await page.evaluate(
    async ({ bytes, at }) => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]))
      const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
      ctx.drawImage(bitmap, 0, 0)
      const scale = bitmap.width / at.rowW
      const px = (x, y) => [...ctx.getImageData(x * scale, y * scale, 1, 1).data.slice(0, 3)]
      return [px(at.rowX, 2), px(at.actsX, 2)]
    },
    {
      bytes: [...png],
      at: { rowW: rowBox.width, rowX: rowBox.width * 0.35, actsX: actsBox.x - rowBox.x + 3 }
    }
  )
  for (let i = 0; i < 3; i++) expect(Math.abs(rowPx[i] - actsPx[i])).toBeLessThanOrEqual(2)
})

// #276: the 16% wash and its 3px bar read as a selection. The colour moved into
// the row's icon well, and what is left on the row is a tint.
test('a coloured row is a faint wash with its well in that colour, and no side bar', async ({
  page
}) => {
  test.setTimeout(120_000)
  await seedSnippet(page, 'Painted one')
  await seedSnippet(page, 'Plain one')
  await openMenu(page, 'Painted one')
  await pick(page, 'rose')
  await page.mouse.move(0, 0)

  const painted = row(page, 'Painted one')
  await expect(painted).toHaveCSS('box-shadow', 'none')
  const alpha = await painted.evaluate((el) =>
    Number(
      getComputedStyle(el)
        .backgroundColor.match(/[\d.]+/g)
        .at(-1)
    )
  )
  expect(alpha).toBeLessThan(0.1)

  const wellGround = (name) =>
    row(page, name)
      .locator('.glyph-well')
      .evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(await wellGround('Painted one')).not.toBe(await wellGround('Plain one'))
})
