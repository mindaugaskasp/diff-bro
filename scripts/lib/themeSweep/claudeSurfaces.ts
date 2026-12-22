import { fakeProposals, seedClaudeInbox } from './claudeInbox.ts'
import { DIM, HOVER_STEP, TEXT } from './floors.ts'
import { closeSettingsDialog, showPanel, stayOpen } from './pageSteps.ts'
import { openClaudePane } from './settingsPanes.ts'
import { restoreProposals } from './storeEdits.ts'
import type { Surface } from './Surface.ts'

const claudeSettings: Surface = {
  name: 'claude-settings',
  open: async (page) => {
    const dlg = await openClaudePane(page)
    const master = dlg.getByLabel('Let Claude apps on this computer use Diff Bro')
    if (await master.isChecked()) await master.uncheck()
    await master.check()
    await dlg.getByRole('alertdialog').waitFor()
  },
  close: async (page) => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
    await closeSettingsDialog(page)
  },
  probes: {
    intro: ['.claude-settings .dialog-note', TEXT],
    'checkbox label': ['.claude-settings .setting-toggle span', TEXT],
    'switch note': ['.claude-settings .setting-note', TEXT],
    'warning title': ['.claude-warning-title', TEXT],
    'warning text': ['.claude-warning li', TEXT]
  }
}

const claudeConnect: Surface = {
  name: 'claude-connect',
  open: async (page) => {
    const dlg = await openClaudePane(page)
    const master = dlg.getByLabel('Let Claude apps on this computer use Diff Bro')
    if (!(await master.isChecked())) {
      await master.check()
      await dlg
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Enable', exact: true })
        .click()
    }
    await dlg.locator('.app-row').first().waitFor()
  },
  close: async (page) => {
    await page.getByLabel('Let Claude apps on this computer use Diff Bro').uncheck()
    await closeSettingsDialog(page)
  },
  probes: {
    'app name': ['.app-row .app-name', TEXT],
    'app status': ['.app-row .app-status', TEXT],
    'manual heading': ['.setup-manual', TEXT],
    command: ['.setup-block code', TEXT]
  }
}

// A header shows its count and chevron only while collapsed (#276).
const tagTree: Surface = {
  name: 'tag-tree',
  open: async (page) => {
    await showPanel(page, 'snippets')
    await page.locator('.ts-head[aria-expanded="true"]').last().click()
    await page.locator('.ts-head[aria-expanded="false"]').first().waitFor()
    await page.mouse.move(0, 0)
  },
  close: (page) => page.locator('.ts-head[aria-expanded="false"]').first().click(),
  probes: {
    'section label': ['.ts-head .ts-label', TEXT],
    'section count': ['.ts-head[aria-expanded="false"] .ts-count', TEXT],
    'section chevron': ['.ts-head[aria-expanded="false"] .ts-chev', DIM],
    'section, hovered': ['.ts-head', HOVER_STEP, 'step', 'hover'],
    'section label, hovered': ['.ts-head', TEXT, 'text', 'hover'],
    'section count, hovered': ['.ts-head[aria-expanded="false"] .ts-count', TEXT, 'text', 'hover'],
    'manage button, hovered': ['.ts-more', DIM, 'text', 'hover'],
    '# button': ['.hash-btn', DIM]
  }
}

const libraryRow: Surface = {
  name: 'library-row',
  open: async (page) => {
    await showPanel(page, 'snippets')
    await page.locator('.snippets-section .row .row-kind').first().waitFor()
  },
  close: stayOpen,
  probes: {
    'icon on its well': ['.snippets-section .row .glyph-well', DIM],
    'kind word': ['.snippets-section .row .row-kind', TEXT],
    'tag word': ['.snippets-section .row .tag-word', TEXT],
    'row name': ['.snippets-section .row .nm', TEXT]
  }
}

const claudeProposals: Surface = {
  name: 'claude-proposals',
  open: async (page, { profileDir }) => {
    await seedClaudeInbox(page, profileDir)
    await showPanel(page, 'snippets')
    await page.locator('.proposals .pg-entry').first().click()
    await page.getByRole('region', { name: 'Proposed by Claude' }).waitFor()
  },
  close: (page) => page.locator('.diff-tabs .tab.active .tab-close').click(),
  probes: {
    'group title': ['.pg-head .pg-title', TEXT],
    'group count': ['.pg-head .count-chip', TEXT],
    'proposal name': ['.pg-row .row-2-name', TEXT],
    'proposal keyline': ['.pg-row', DIM, 'outline'],
    'glyph on its well': ['.pg-row .glyph-well', TEXT],
    'segment count': ['.seg-badge', TEXT],
    'bar title': ['.pb-title', TEXT],
    'bar note': ['.pb-note', TEXT]
  }
}

// #287: Discard all sits on the header's tinted face, not on the panel.
const proposalsHeader: Surface = {
  name: 'proposals-header',
  open: fakeProposals,
  close: restoreProposals,
  probes: {
    'group count': ['.pg-head .count-chip', TEXT],
    'Discard all label': ['.pg-head .btn-ghost', TEXT],
    'Select label': ['.pg-head .btn:not(.btn-ghost)', TEXT],
    'Discard all label, hovered': ['.pg-head .btn-ghost', TEXT, 'text', 'hover']
  }
}

const proposalsDiscardAll: Surface = {
  name: 'proposals-discard-all',
  open: async (page) => {
    await fakeProposals(page)
    await page.locator('.proposals .pg-head .btn-ghost').click()
    await page.getByRole('dialog', { name: 'Discard all proposals?' }).waitFor()
  },
  close: async (page) => {
    const dialog = page.getByRole('dialog', { name: 'Discard all proposals?' })
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
    await dialog.waitFor({ state: 'detached' })
    await restoreProposals(page)
  },
  probes: {
    'dialog note': ['.dialog .dialog-note', TEXT],
    'cancel label': ['.dialog .dialog-actions .btn-ghost', TEXT],
    'confirm label': ['.dialog .dialog-actions .btn-primary', TEXT]
  }
}

export const CLAUDE_SURFACES: readonly Surface[] = [
  claudeSettings,
  claudeConnect,
  tagTree,
  libraryRow,
  claudeProposals,
  proposalsHeader,
  proposalsDiscardAll
]
