import { DIM, HOVER_STEP, SEPARATOR, TEXT } from './floors.ts'
import {
  clearComparison,
  closeReviewSnippet,
  compareTexts,
  openReviewSnippet,
  showPanel,
  stayOpen
} from './pageSteps.ts'
import type { Surface } from './Surface.ts'

const snippetMore: Surface = {
  name: 'snippet-more',
  open: async (page) => {
    await openReviewSnippet(page)
    await page
      .locator('#toolbar-doc-actions')
      .getByRole('button', { name: 'More snippet actions' })
      .click()
    await page.locator('.ctx').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await closeReviewSnippet(page)
  },
  probes: {
    'menu item': ['.ctx .ctx-item:not(:disabled)', TEXT],
    'menu item, disabled': ['.ctx .ctx-item:disabled', DIM],
    'shortcut hint': ['.ctx .ctx-keys', TEXT],
    'menu keyline': ['.ctx', SEPARATOR, 'border']
  }
}

const SAVED_NAME = 'Sweep more menu'

const diffRowMore: Surface = {
  name: 'diff-row-more',
  open: async (page) => {
    await page.locator('.diff-tabs .add').click()
    await compareTexts(page, 'before', 'after')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const save = page.getByRole('dialog', { name: 'Save diff' })
    await save.getByLabel('Name', { exact: true }).fill(SAVED_NAME)
    await save.getByRole('button', { name: 'Save', exact: true }).click()
    await showPanel(page, 'diffs')
    await page.locator('li.diff', { hasText: SAVED_NAME }).click({ button: 'right' })
    await page.locator('.rcm').waitFor()
  },
  close: async (page) => {
    const row = page.locator('li.diff', { hasText: SAVED_NAME })
    await page.locator('.rcm').getByRole('menuitem', { name: 'Delete…' }).click()
    const ask = page.getByRole('dialog').filter({ hasText: SAVED_NAME })
    await ask.getByRole('button', { name: /^Delete/ }).click()
    await row.waitFor({ state: 'detached' })
    await clearComparison(page)
  },
  probes: {
    'menu item': ['.rcm .ctx-item:not(.danger)', TEXT],
    'Delete… on the menu': ['.rcm .ctx-item.danger', TEXT],
    'menu keyline': ['.rcm', SEPARATOR, 'border']
  }
}

const tabMenu: Surface = {
  name: 'tab-menu',
  open: async (page) => {
    await page.locator('.diff-tabs .add').click()
    await compareTexts(page, 'before', 'after')
    await page.locator('.diff-tabs .tab').first().click({ button: 'right' })
    await page.locator('.ctx').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await page.locator('.ctx').waitFor({ state: 'detached' })
    await clearComparison(page)
  },
  probes: {
    'menu item': ['.ctx .ctx-item:not(:disabled):not(.danger)', TEXT],
    'Close All on the menu': ['.ctx .ctx-item.danger', TEXT]
  }
}

const startSurface: Surface = {
  name: 'start-surface',
  open: async (page) => {
    const plus = page.locator('.diff-tabs .add')
    if ((await plus.getAttribute('aria-pressed')) !== 'true') await plus.click()
    await page.locator('.start-tiles .tile').first().waitFor()
  },
  close: stayOpen,
  probes: {
    heading: ['.start-head h2', TEXT],
    subtitle: ['.start-head .meta', TEXT],
    'tile name': ['.start-tiles .tile .row-2-name', TEXT],
    'diff glyph on its well': ['.start-tiles .glyph-well[data-hue="diff"]', TEXT],
    'snippet glyph on its well': ['.start-tiles .glyph-well[data-hue="snippet"]', TEXT],
    'tile face, hovered': ['.start-tiles .tile', HOVER_STEP, 'step', 'hover'],
    'tile name, hovered': ['.start-tiles .tile', TEXT, 'text', 'hover']
  }
}

const snippetTab: Surface = {
  name: 'snippet-tab',
  open: async (page) => {
    await showPanel(page, 'snippets')
    await page.locator('.snippets-section .row .entry').first().click()
    await page.locator('.snippet-doc:visible').waitFor()
  },
  close: async (page) => {
    await page.locator('.diff-tabs .tab.active .tab-close').click()
    await showPanel(page, 'home')
  },
  probes: {
    'tab name': ['.diff-tabs .tab.active .name', TEXT],
    'tab kind glyph': ['.diff-tabs .tab.active .kind', DIM],
    'new-tab +': ['.diff-tabs .add', TEXT],
    'new-tab keyline': ['.diff-tabs .add', DIM, 'border'],
    'snippet name': ['.snippet-doc .doc-name input', TEXT]
  }
}

const keysPanel: Surface = {
  name: 'keys-panel',
  open: async (page) => {
    await showPanel(page, 'keys')
    await page.locator('.keys-panel .key-card').waitFor()
  },
  close: (page) => showPanel(page, 'home'),
  probes: {
    'key title': ['.keys-panel .key-title', TEXT],
    fingerprint: ['.keys-panel .key-fp', TEXT],
    heading: ['.keys-panel h3', TEXT],
    'guide step': ['.keys-panel .steps li', TEXT],
    'step number': ['.keys-panel .num', TEXT]
  }
}

export const ROW_MENU_SURFACES: readonly Surface[] = [
  snippetMore,
  diffRowMore,
  tabMenu,
  startSurface,
  snippetTab,
  keysPanel
]
