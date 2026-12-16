import { DIM, TEXT } from './floors.ts'
import { summonAfresh } from './launcher.ts'
import type { Surface } from './Surface.ts'

// Summoned afresh: the launcher re-reads the theme only when it is shown.
const launcherRows: Surface = {
  name: 'launcher-rows',
  window: 'launcher',
  open: async (page, { app }) => {
    await summonAfresh(app)
    await page.locator('.ql-input').press('ArrowDown')
    await page.locator('.ql-res').first().waitFor()
    await page.keyboard.press('ArrowDown')
    await page.locator('.ql-foot-crumb').waitFor()
  },
  close: (page) => page.keyboard.press('ArrowUp'),
  probes: {
    'section label': ['.ql-label', TEXT],
    'row name': ['.ql-res:not(.sel) .ql-name', TEXT],
    'icon on its well': ['.ql-res .glyph-well', DIM],
    'tool count': ['.ql-res.section .ql-kind', TEXT],
    'name on the selected row': ['.ql-res.sel .ql-name', TEXT],
    'tag word': ['.ql-res:not(.sel) .ql-tags .tw-label', TEXT],
    'tag word on the selected row': ['.ql-res.sel .ql-tags .tw-label', TEXT],
    'footer crumb': ['.ql-foot-crumb', TEXT],
    'footer label': ['.ql-foot-hint', TEXT],
    'footer key': ['.ql-foot .ql-kbd', TEXT],
    'fold chevron': ['.ql-res.section .ql-mark', DIM],
    'shelf toggle': ['.ql-shelf', DIM]
  }
}

const launcherTools: Surface = {
  name: 'launcher-tools',
  window: 'launcher',
  open: async (page) => {
    await page.locator('.ql-input').fill('e')
    await page.locator('.ql-res .glyph-well[data-hue="encode"]').first().waitFor()
  },
  close: (page) => page.locator('.ql-input').fill(''),
  probes: {
    'encode glyph on its well': ['.ql-res .glyph-well[data-hue="encode"]', TEXT],
    'format glyph on its well': ['.ql-res .glyph-well[data-hue="format"]', TEXT],
    'generate glyph on its well': ['.ql-res .glyph-well[data-hue="generate"]', TEXT],
    'inspect glyph on its well': ['.ql-res .glyph-well[data-hue="inspect"]', TEXT],
    'secret or open-in-app mark': ['.ql-badge', DIM]
  }
}

// The launcher card is --bg-panel over a transparent window, a ground the main window never shows.
const launcherCompose: Surface = {
  name: 'launcher-compose',
  window: 'launcher',
  open: async (page) => {
    await page.keyboard.press('ControlOrMeta+n')
    await page.locator('.ql-compose').waitFor()
    await page.locator('.ql-compose-name').fill('Exam')
    await page.locator('.ql-compose-text').fill('SELECT id FROM orders;')
    await page.locator('.ql-compose-hl .syn-keyword').first().waitFor()
    await page.locator('.ql-compose-back').click()
    await page.locator('.ql-compose-ask').waitFor()
  },
  // A dirty draft survives Escape and would greet the next launcher surface.
  close: async (page) => {
    await page.locator('.ql-compose-name').fill('')
    await page.locator('.ql-compose-text').fill('')
    await page.keyboard.press('Escape')
  },
  probes: {
    'compose name': ['.ql-compose-name', TEXT],
    'discard question': ['.ql-compose-ask', TEXT],
    'Discard label': ['.ql-compose-discard', TEXT],
    'language pill label': ['.ql-compose-lang', TEXT],
    'body keyword': ['.ql-compose-hl .syn-keyword', TEXT],
    'name ghost': ['.name-ghost', DIM]
  }
}

const launcherDraft: Surface = {
  name: 'launcher-draft',
  window: 'launcher',
  open: async (page, { app }) => {
    await page.keyboard.press('ControlOrMeta+n')
    await page.locator('.ql-compose-text').fill('kept for later')
    await summonAfresh(app)
    await page.locator('.ql-compose-draft').waitFor()
  },
  close: async (page) => {
    await page.locator('.ql-compose-text').fill('')
    await page.keyboard.press('Escape')
  },
  probes: { 'Draft chip': ['.ql-compose-draft', TEXT] }
}

export const LAUNCHER_SURFACES: readonly Surface[] = [
  launcherRows,
  launcherTools,
  launcherCompose,
  launcherDraft
]
