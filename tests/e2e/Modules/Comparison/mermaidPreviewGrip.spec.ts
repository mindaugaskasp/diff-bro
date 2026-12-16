import type { Locator, Page } from '@playwright/test'
import { THEMES } from '../../../../src/Modules/Settings/Domain/Theme/themes.ts'
import { expect, test } from '../../Support/fixtures.ts'

const DEFAULT_PREVIEW_HEIGHT = 324

type Rgba = readonly [number, number, number, number]

async function openDiagram(page: Page): Promise<Locator> {
  await page
    .locator('aside.saved')
    .getByText('Example — Mermaid diagram', { exact: true })
    .first()
    .click()
  const editor = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(editor.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()
  return editor
}

const channelAt = (channels: readonly number[], index: number, fallback: number): number =>
  channels[index] ?? fallback

// A `color(srgb …)` value carries 0–1 channels; `rgb(…)` carries 0–255.
function channelsOf(color: string): Rgba {
  const channels = (color.match(/[\d.]+/g) ?? []).map(Number)
  const scale = color.startsWith('color(') ? 255 : 1
  return [
    channelAt(channels, 0, 0) * scale,
    channelAt(channels, 1, 0) * scale,
    channelAt(channels, 2, 0) * scale,
    channelAt(channels, 3, 1)
  ]
}

const linear = (channel: number): number =>
  channel / 255 <= 0.03928 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4

const luminance = ([red, green, blue]: Rgba): number =>
  0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)

function contrastOf(markColor: string, groundColor: string): number {
  const mark = channelsOf(markColor)
  const ground = channelsOf(groundColor)
  const over = (index: 0 | 1 | 2): number => mark[index] * mark[3] + ground[index] * (1 - mark[3])
  const painted: Rgba = [over(0), over(1), over(2), 1]
  const shades = [luminance(painted), luminance(ground)]
  return (Math.max(...shades) + 0.05) / (Math.min(...shades) + 0.05)
}

// WCAG contrast of the grip's mark against the preview's own ground.
async function gripContrast(editor: Locator): Promise<number> {
  const colors = await editor.locator('.mmd-grip').evaluate((grip) => {
    if (!grip.parentElement) throw new Error('the grip has no preview around it')
    return {
      ground: getComputedStyle(grip.parentElement).backgroundColor,
      mark: getComputedStyle(grip, '::after').backgroundColor
    }
  })
  return contrastOf(colors.mark, colors.ground)
}

for (const { id: theme } of THEMES) {
  test(`the resize line shows at rest on ${theme}`, async ({ page }) => {
    await page.evaluate((name) => {
      document.documentElement.dataset['theme'] = name
    }, theme)
    const editor = await openDiagram(page)
    await page.mouse.move(0, 0)
    expect(await gripContrast(editor)).toBeGreaterThanOrEqual(3)
  })
}

test('the preview opens tall enough to read a diagram', async ({ page }) => {
  const editor = await openDiagram(page)
  const body = editor.locator('.mmd-preview-body')
  expect(await body.evaluate((previewBody) => previewBody.getBoundingClientRect().height)).toBe(
    DEFAULT_PREVIEW_HEIGHT
  )
})
