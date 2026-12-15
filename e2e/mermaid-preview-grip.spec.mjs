import { test, expect } from './fixtures.mjs'
import { THEMES } from '../src/Modules/Settings/Domain/Theme/themes.ts'

// The preview under a diagram snippet is resized from a line along its top. That
// line must be seen at rest on every ground, and the preview opens tall enough
// to read a diagram without dragging it first.

const DEFAULT_PREVIEW_HEIGHT = 324

async function openDiagram(page) {
  await page
    .locator('aside.saved')
    .getByText('Example — Mermaid diagram', { exact: true })
    .first()
    .click()
  const editor = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(editor.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()
  return editor
}

// WCAG contrast of the grip's mark against the preview's own ground.
const gripContrast = (editor) =>
  editor.locator('.mmd-grip').evaluate((grip) => {
    const channels = (color) => {
      const parts = color.match(/[\d.]+/g).map(Number)
      if (!color.startsWith('color(')) return parts.slice(0, 4)
      return [...parts.slice(0, 3).map((part) => part * 255), parts[3] ?? 1]
    }
    const linear = (x) =>
      x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4
    const lum = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
    const ground = channels(getComputedStyle(grip.parentElement).backgroundColor)
    const mark = channels(getComputedStyle(grip, '::after').backgroundColor)
    const alpha = mark[3] ?? 1
    const painted = [0, 1, 2].map((i) => mark[i] * alpha + ground[i] * (1 - alpha))
    const [hi, lo] = [lum(painted), lum(ground)].sort((a, b) => b - a)
    return (hi + 0.05) / (lo + 0.05)
  })

for (const { id: theme } of THEMES) {
  test(`the resize line shows at rest on ${theme}`, async ({ page }) => {
    await page.evaluate((name) => (document.documentElement.dataset.theme = name), theme)
    const editor = await openDiagram(page)
    await page.mouse.move(0, 0)
    expect(await gripContrast(editor)).toBeGreaterThanOrEqual(3)
  })
}

test('the preview opens tall enough to read a diagram', async ({ page }) => {
  const editor = await openDiagram(page)
  const body = editor.locator('.mmd-preview-body')
  expect(await body.evaluate((el) => el.getBoundingClientRect().height)).toBe(
    DEFAULT_PREVIEW_HEIGHT
  )
})
