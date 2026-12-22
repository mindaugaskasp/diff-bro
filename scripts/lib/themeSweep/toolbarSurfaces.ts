import { DIM, HOVER_STEP, SEPARATOR, TEXT } from './floors.ts'
import {
  closeReviewSnippet,
  loadStructureDiff,
  openReviewSnippet,
  showPanel,
  stayOpen
} from './pageSteps.ts'
import type { Surface } from './Surface.ts'

// deps-diff's Clear removed the startup diff, so it is reloaded rather than assumed.
const statusBand: Surface = {
  name: 'status-band',
  open: async (page) => {
    if (!(await page.locator('.status-band').count())) await loadStructureDiff(page)
    await page.locator('.status-band').waitFor()
  },
  close: stayOpen,
  probes: {
    'count, added': ['.status-band .add', TEXT],
    'count, changed': ['.status-band .chg', TEXT],
    'count, removed': ['.status-band .del', TEXT],
    'band label': ['.status-band', TEXT],
    'change place': ['.status-band .change-place', TEXT],
    'current row ring': ['.sd-row.current', SEPARATOR, 'outline']
  }
}

const paneLabels: Surface = {
  name: 'pane-labels',
  open: async (page) => {
    if (!(await page.locator('.pane-label').count())) await loadStructureDiff(page)
    await page.locator('.pane-label').first().waitFor()
  },
  close: stayOpen,
  probes: {
    label: ['.pane-label', TEXT],
    'label face, hovered': ['.pane-label', HOVER_STEP, 'step', 'hover'],
    'label, hovered': ['.pane-label', TEXT, 'text', 'hover']
  }
}

const toolbarActions: Surface = {
  name: 'toolbar-actions',
  open: (page) => page.locator('.toolbar .group.actions .btn').first().waitFor(),
  close: stayOpen,
  probes: {
    'action, resting': ['.toolbar .group.actions .btn:not(:disabled)', TEXT],
    // checkThemeDepth holds --text-on-accent over --accent to 4.5 (`onAccent/accent`).
    'action, primary': ['.toolbar .group.actions .btn-primary', 3.0],
    'action, disabled': ['.toolbar .group.actions .btn:disabled', DIM],
    'view trigger': ['.toolbar .anchor .btn', TEXT]
  }
}

const toolbarSnippetActions: Surface = {
  name: 'toolbar-snippet-actions',
  open: async (page) => {
    await openReviewSnippet(page)
    await page.locator('#toolbar-doc-actions .btn-primary').waitFor()
  },
  close: async (page) => {
    await closeReviewSnippet(page)
    await page.locator('#toolbar-doc-actions .btn').first().waitFor({ state: 'detached' })
  },
  probes: {
    'action, resting': ['#toolbar-doc-actions .btn:not(:disabled):not(.btn-primary)', TEXT],
    'save, nothing to save': ['#toolbar-doc-actions .btn-primary:disabled', DIM]
  }
}

const viewMenu: Surface = {
  name: 'view-menu',
  open: async (page) => {
    await page
      .locator('.toolbar')
      .getByRole('button', { name: /^View\b/ })
      .click()
    await page.locator('.popover').waitFor()
  },
  close: (page) => page.keyboard.press('Escape'),
  probes: {
    // On beacon, matrix and neon this keyline is the only thing lifting the panel off the bar.
    'panel keyline': ['.popover', SEPARATOR],
    'row label': ['.popover-row:not(.off) .popover-line', TEXT],
    'row reason': ['.popover-row .popover-why', TEXT],
    'row, unavailable': ['.popover-row.off .popover-line', DIM],
    'trigger, open': ['.toolbar .anchor .btn.active', TEXT]
  }
}

// Its rail is a ::after querySelector cannot reach; the badge's keyline is the same pair.
const newRow: Surface = {
  name: 'new-row',
  open: async (page) => {
    await showPanel(page, 'snippets')
    await page.locator('[data-tour="snippet-new"]').click()
    const editor = page.getByRole('region', { name: 'New snippet' })
    await editor.getByPlaceholder('Snippet name…').fill('Theme sweep row')
    await editor.locator('.editor').click()
    await page.keyboard.type('sweep')
    await page
      .locator('#toolbar-doc-actions')
      .getByRole('button', { name: 'Save', exact: true })
      .click()
    await page.locator('.row.is-new .new-badge').waitFor()
    // Past the 4s wash, so what is measured is the state that stays.
    await page.waitForTimeout(4200)
  },
  // Deleted, not retired: a leftover row shifts every later surface.
  close: async (page) => {
    await page.locator('.diff-tabs .tab.active .tab-close').click()
    await page.locator('.row.is-new').click({ button: 'right' })
    await page.locator('.rcm').getByRole('menuitem', { name: 'Delete…' }).click()
    const dialog = page.getByRole('dialog', { name: 'Delete snippet?' })
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
    await page.locator('.row.is-new').waitFor({ state: 'detached' })
  },
  probes: {
    'badge label': ['.row.is-new .new-badge', TEXT],
    'row name': ['.row.is-new .nm', TEXT]
  }
}

export const TOOLBAR_SURFACES: readonly Surface[] = [
  statusBand,
  paneLabels,
  toolbarActions,
  toolbarSnippetActions,
  viewMenu,
  newRow
]
