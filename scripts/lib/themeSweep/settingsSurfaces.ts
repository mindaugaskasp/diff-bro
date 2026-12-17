import { DIM, HOVER_STEP, SEPARATOR, TEXT } from './floors.ts'
import {
  clearComparison,
  closeSettingsDialog,
  loadStructureDiff,
  openSettingsPage,
  showPanel,
  stayOpen
} from './pageSteps.ts'
import type { Surface } from './Surface.ts'
import { dragFirstRowToStart } from './dragRow.ts'

const settingsEmail: Surface = {
  name: 'settings-email',
  open: async (page) => {
    const dlg = await openSettingsPage(page, 'Email')
    await dlg.locator('.email-settings').waitFor()
  },
  close: closeSettingsDialog,
  probes: {
    'field label': ['.email-settings .field-label', DIM],
    'subject input': ['.email-settings input', TEXT],
    'template note': ['.email-settings .setting-note', TEXT]
  }
}

const settingsNav: Surface = {
  name: 'settings-nav',
  open: async (page) => {
    await openSettingsPage(page, 'Claude')
    await page.locator('.settings-nav .nav-item.active').waitFor()
  },
  close: closeSettingsDialog,
  probes: {
    'group heading': ['.settings-nav .nav-heading', TEXT],
    'page label': ['.settings-nav .nav-item:not(.active)', TEXT],
    'active page label': ['.settings-nav .nav-item.active', TEXT],
    'page face, hovered': ['.settings-nav .nav-item:not(.active)', HOVER_STEP, 'step', 'hover'],
    'page label, hovered': ['.settings-nav .nav-item:not(.active)', TEXT, 'text', 'hover']
  }
}

const settingsAppearance: Surface = {
  name: 'settings-appearance',
  open: async (page) => {
    await openSettingsPage(page, 'Appearance')
    await page.locator('.theme-tile.active').waitFor()
  },
  close: closeSettingsDialog,
  probes: {
    'tile label': ['.theme-tile .tile-name', TEXT],
    'group subhead': ['.group-label', DIM],
    'selected tile ring': ['.theme-tile.active', DIM, 'border'],
    'resting tile edge': ['.theme-tile:not(.active)', DIM, 'border']
  }
}

const settingsLimits: Surface = {
  name: 'settings-limits',
  open: async (page) => {
    const dlg = await openSettingsPage(page, 'Limits')
    await dlg.locator('.limits .unit').first().waitFor()
  },
  close: closeSettingsDialog,
  probes: {
    'limit name': ['.limits .row .name', TEXT],
    'limit unit': ['.limits .row .unit', TEXT]
  }
}

const sidebarAffordances: Surface = {
  name: 'sidebar-affordances',
  open: async (page) => {
    await showPanel(page, 'diffs')
    await page.locator('.actions-slot .btn-icon').first().waitFor()
    await page.locator('.empty-cta .btn-primary').first().waitFor()
  },
  close: stayOpen,
  probes: {
    'section add button': ['.actions-slot .btn-icon', DIM],
    // `.btn-primary`'s label on --accent, which checkThemeDepth holds app-wide at 4.5.
    'empty-section CTA label': ['.empty-cta .btn-primary', DIM],
    'empty-section prompt': ['.empty-cta p', DIM]
  }
}

// Teal: the darkest of the six once re-lightened, so the worst wash the name must read on.
const snippetColour: Surface = {
  name: 'snippet-colour',
  open: async (page) => {
    await showPanel(page, 'snippets')
    const row = page.locator('.snippets-section .row').first()
    await row.waitFor()
    await row.click({ button: 'right' })
    await page.locator('.rcm').waitFor()
    await page.locator('.rcm [data-color="teal"]').click()
    await page.locator('.rcm').waitFor({ state: 'detached' })
    await page.locator('.row[data-color]').first().waitFor()
    await row.click({ button: 'right' })
    await page.locator('.rcm').waitFor()
    await page.locator('.rcm [data-color="rose"]').hover()
  },
  close: async (page) => {
    await page.locator('.rcm [data-color="none"]').click()
    await page.locator('.rcm').waitFor({ state: 'detached' })
  },
  probes: {
    'name on a coloured row': ['.row[data-color] .nm', TEXT],
    'kind on a coloured row': ['.row[data-color] .row-kind', TEXT],
    'icon on a coloured well': ['.row[data-color] .glyph-well', DIM],
    'menu label': ['.rcm-hd', DIM],
    'menu keyline': ['.rcm', SEPARATOR, 'border'],
    'cursor keyline': ['.rcm-sw.hot', DIM, 'border'],
    'menu item': ['.rcm .ctx-item:not(.danger)', TEXT],
    'secret item': ['.rcm .ctx-item[role="menuitemcheckbox"]', TEXT],
    'Delete… on the menu': ['.rcm .ctx-item.danger', TEXT]
  }
}

const waitingForSecond: Surface = {
  name: 'waiting-for-second',
  open: async (page) => {
    // Dropping into a pane that already holds a comparison gives a diff, not a wait.
    await clearComparison(page)
    await showPanel(page, 'snippets')
    await page.locator('.snippets-section .row[draggable="true"]').first().waitFor()
    await page.evaluate(dragFirstRowToStart)
    await page.locator('.waiting').waitFor()
  },
  // The only surface that disturbs the shared structure diff, so it puts it back.
  close: async (page) => {
    await clearComparison(page)
    await loadStructureDiff(page)
  },
  probes: {
    'waiting slot label': ['.wait-slot.open .wait-label', TEXT],
    'waiting title': ['.wait-slot.open .wait-title', TEXT],
    'Choose file label': ['.wait-actions .choose-file', TEXT],
    'Compare with text label': ['.wait-actions .compare-text', TEXT],
    'waiting action, hovered': ['.wait-actions .compare-text', HOVER_STEP, 'step', 'hover'],
    'waiting action label, hovered': ['.wait-actions .compare-text', TEXT, 'text', 'hover'],
    'loaded side label': ['.pane-label', TEXT]
  }
}

export const SETTINGS_SURFACES: readonly Surface[] = [
  settingsEmail,
  settingsNav,
  settingsAppearance,
  settingsLimits,
  sidebarAffordances,
  snippetColour,
  waitingForSecond
]
