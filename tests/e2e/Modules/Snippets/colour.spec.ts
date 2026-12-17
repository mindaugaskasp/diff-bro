import type { Locator, Page } from '@playwright/test'
import {
  docActions,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openNewSnippet,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// Only a launched app resolves `oklch(from …)` and `color-mix`, so contrast is measured here.

const row = (page: Page, name: string): Locator =>
  page.locator('.snippets-section .row', { hasText: name }).first()
const menu = (page: Page): Locator => page.locator('.rcm')

async function seedSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, 'seeded body')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

const openMenu = async (page: Page, name: string): Promise<void> => {
  await row(page, name).click({ button: 'right' })
  await expect(menu(page)).toBeVisible()
}

const pick = async (page: Page, color: string): Promise<void> => {
  await menu(page).locator(`[data-color="${color}"]`).click()
  await expect(menu(page)).toHaveCount(0)
}

// WCAG contrast of the name on the ground the row actually paints: the wash mixes over the panel.
const contrastOfName = (page: Page, name: string): Promise<number> =>
  row(page, name).evaluate((rowElement) => {
    const channelPattern = /[\d.]+/g
    const channels = (color: string): number[] => (color.match(channelPattern) ?? []).map(Number)
    const luminance = (color: string): number => {
      const [red = 0, green = 0, blue = 0] = channels(color)
        .slice(0, 3)
        .map((channel) => {
          const x = channel / 255
          return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
        })
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    }
    const ground = (node: Element | null): string => {
      for (let element = node; element; element = element.parentElement) {
        const background = getComputedStyle(element).backgroundColor
        if ((channels(background)[3] ?? 1) === 1) return background
      }
      return 'rgb(255, 255, 255)'
    }
    const paint = (over: string, under: string): string => {
      const top = channels(over)
      const bottom = channels(under)
      const alpha = top[3] ?? 1
      const mixed = [0, 1, 2].map(
        (index) => (top[index] ?? 0) * alpha + (bottom[index] ?? 0) * (1 - alpha)
      )
      return `rgb(${mixed.join(',')})`
    }
    const nameElement = rowElement.querySelector('.nm')
    if (!nameElement) throw new Error('the row has no name')
    const ink = luminance(getComputedStyle(nameElement).color)
    const paper = luminance(
      paint(getComputedStyle(rowElement).backgroundColor, ground(rowElement.parentElement))
    )
    return (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05)
  })

type Box = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>

function boxOf(box: Box | null, what: string): Box {
  if (!box) throw new Error(`${what} is off screen`)
  return box
}

test('right-click paints the row, and the menu remembers what it is', async ({ page }) => {
  test.setTimeout(120_000)
  await seedSnippet(page, 'Deploy rollback')

  await expect(row(page, 'Deploy rollback')).not.toHaveAttribute('data-color', /./)

  await openMenu(page, 'Deploy rollback')
  await pick(page, 'blue')
  await expect(row(page, 'Deploy rollback')).toHaveAttribute('data-color', 'blue')

  const wash = await row(page, 'Deploy rollback').evaluate(
    (element) => getComputedStyle(element).backgroundColor
  )
  expect(wash).not.toMatch(/rgba\(0, 0, 0, 0\)/)

  // A menu that opens on someone else's answer recolours by accident.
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

  // Opens on Copy; the swatches follow the row's actions, and → steps on.
  await expect(menu(page).locator('.hot')).toHaveText('Copy')
  const actions = await menu(page)
    .locator('.rcm-row')
    .locator('xpath=preceding-sibling::button')
    .count()
  for (const key of [...Array.from({ length: actions }, () => 'ArrowDown'), 'ArrowRight', 'Enter'])
    await page.keyboard.press(key)
  await expect(menu(page)).toHaveCount(0)
  await expect(row(page, 'Kafka lag query')).toHaveAttribute('data-color', 'amber')
})

test('every colour keeps the name above the reading floor, light and dark', async ({ page }) => {
  test.setTimeout(180_000)
  await seedSnippet(page, 'Contrast probe')
  const was = await page.evaluate(() => document.documentElement.dataset['theme'])

  for (const theme of ['light', 'dark']) {
    await page.evaluate((wanted) => {
      document.documentElement.setAttribute('data-theme', wanted)
    }, theme)
    for (const colour of ['rose', 'amber', 'green', 'teal', 'blue', 'violet']) {
      await openMenu(page, 'Contrast probe')
      await pick(page, colour)
      const ratio = await contrastOfName(page, 'Contrast probe')
      expect(ratio, `${colour} on ${theme}`).toBeGreaterThanOrEqual(4.5)
    }
  }
  await page.evaluate((wanted) => {
    document.documentElement.setAttribute('data-theme', String(wanted))
  }, was)
})

test('the launcher shows the colour, and it survives a relaunch', async () => {
  skipUnlessWindowsMayShow('summons Quick Look')
  test.setTimeout(120_000)
  const dir = freshProfileDir()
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

    const [launcher] = await Promise.all([
      app.waitForEvent('window'),
      page.evaluate(() => window.api.quickLookToggle())
    ])
    await launcher.waitForLoadState('domcontentloaded')
    await launcher.locator('.ql-input').fill('Deploy rollback')
    // Not the create row, which a `hasText` match picks up as well.
    const found = launcher.locator('.ql-res:not(.ql-res-create)', { hasText: 'Deploy rollback' })
    await expect(found).toHaveAttribute('data-color', 'violet')
    await expect(found).toHaveClass(/sel/)
    const shown = await found.evaluate((element) => getComputedStyle(element).backgroundColor)
    expect(shown).not.toMatch(/rgba\(0, 0, 0, 0\)/)
  } finally {
    await app.close()
  }
})

// The strip is opaque, so it must match the hovered row's composed colour; read off
// rendered pixels, since computed styles hide how an out-of-gamut ink clamps.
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
  const rowBox = boxOf(await target.boundingBox(), 'the row')
  const actsBox = boxOf(await acts.boundingBox(), 'the row actions')
  const png = await page.screenshot({ clip: rowBox })
  const [rowPixel, actsPixel] = await page.evaluate(
    async ({ bytes, spot }) => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]))
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
      if (!context) throw new Error('no 2d context')
      context.drawImage(bitmap, 0, 0)
      const scale = bitmap.width / spot.rowW
      const pixel = (x: number, y: number): number[] =>
        [...context.getImageData(x * scale, y * scale, 1, 1).data].slice(0, 3)
      return [pixel(spot.rowX, 2), pixel(spot.actsX, 2)]
    },
    {
      bytes: [...png],
      spot: { rowW: rowBox.width, rowX: rowBox.width * 0.35, actsX: actsBox.x - rowBox.x + 3 }
    }
  )
  for (const [index, channel] of rowPixel.entries()) {
    expect(Math.abs(channel - (actsPixel[index] ?? Number.NaN))).toBeLessThanOrEqual(2)
  }
})

// #276: a 16% wash with a 3px bar read as a selection.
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
  const alpha = await painted.evaluate((element) =>
    Number((getComputedStyle(element).backgroundColor.match(/[\d.]+/g) ?? []).at(-1))
  )
  expect(alpha).toBeLessThan(0.1)

  const wellGround = (name: string): Promise<string> =>
    row(page, name)
      .locator('.glyph-well')
      .evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(await wellGround('Painted one')).not.toBe(await wellGround('Plain one'))
})
