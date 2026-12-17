import { DIM, HOVER_STEP, TEXT } from './floors.ts'
import {
  closeReviewSnippet,
  closeSettingsDialog,
  closeSnippetTab,
  openReviewSnippet,
  openSettingsPage,
  showPanel
} from './pageSteps.ts'
import type { Surface } from './Surface.ts'

const snippetInlineEdit: Surface = {
  name: 'snippet-inline-edit',
  open: async (page) => {
    await openReviewSnippet(page)
    await page.locator('.snippet-doc:visible .editor-area').hover()
    await page.locator('.edit-cue').waitFor()
  },
  close: async (page) => {
    await page.mouse.move(0, 0)
    await page.locator('.diff-tabs .tab.active .tab-close').click()
    await page.locator('.edit-cue').waitFor({ state: 'detached' })
  },
  probes: {
    'click-to-edit cue': ['.edit-cue', TEXT],
    'cue keyline': ['.edit-cue', DIM, 'border'],
    'hover ring': ['.editor-area:not(.editing) .editor', DIM, 'outline']
  }
}

const snippetFormat: Surface = {
  name: 'snippet-format',
  open: async (page) => {
    await showPanel(page, 'snippets')
    await page.locator('[data-tour="snippet-new"]').click()
    const doc = page.getByRole('region', { name: 'New snippet' })
    await doc.locator('.monaco-editor').first().click()
    await page.keyboard.insertText('{"replicas":3}')
    await page.locator('#toolbar-doc-actions .fmt-main:not(:disabled)').waitFor()
  },
  close: closeSnippetTab,
  probes: {
    'Format as label': ['#toolbar-doc-actions .fmt-main', TEXT],
    'type chevron': ['#toolbar-doc-actions .fmt-more', DIM],
    'Format as, hovered': ['#toolbar-doc-actions .fmt-main', HOVER_STEP, 'step', 'hover'],
    'Format as label, hovered': ['#toolbar-doc-actions .fmt-main', TEXT, 'text', 'hover']
  }
}

const snippetTagChips: Surface = {
  name: 'snippet-tag-chips',
  open: async (page) => {
    await openReviewSnippet(page)
    const doc = page.locator('.snippet-doc:visible')
    await doc.getByRole('button', { name: 'Add tag' }).click()
    await doc.locator('.tag-pop').waitFor()
  },
  // Nothing was changed, so its tab closes without asking.
  close: async (page) => {
    await page.locator('.diff-tabs .tab.active .tab-close').click()
    await page.locator('.tag-row').waitFor({ state: 'detached' })
  },
  probes: {
    'add input text': ['.snippet-doc .input-pill .taginput', TEXT],
    count: ['.tag-pop .cap', TEXT],
    suggestion: ['.tag-pop .sugg', TEXT],
    'input keyline': ['.snippet-doc .input-pill', DIM, 'border']
  }
}

const snippetStatusBar: Surface = {
  name: 'snippet-status-bar',
  open: async (page) => {
    await openReviewSnippet(page)
    await page.locator('.snippet-doc:visible .tt-trigger').hover()
    await page.locator('.tt-pop').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await closeReviewSnippet(page)
    await page.locator('.editor-status').waitFor({ state: 'detached' })
  },
  probes: {
    'status text': ['.snippet-doc .editor-status', TEXT],
    'zoom level': ['.snippet-doc .es-level', TEXT],
    'syntax picker': ['.snippet-doc .es-lang', TEXT],
    'line number': ['.snippet-doc .editor .line-numbers', TEXT],
    'popover hint': ['.tt-pop .tt-hint', TEXT],
    'built-in tag': ['.tt-pop .tt-tag', TEXT],
    'built-in value': ['.tt-pop .tt-value', TEXT],
    'fill-in chip': ['.tt-pop .tt-chip', TEXT]
  }
}

const editorText: Surface = {
  name: 'editor-text',
  open: async (page) => {
    const dlg = await openSettingsPage(page, 'Appearance')
    await dlg.locator('.font-preview').scrollIntoViewIfNeeded()
  },
  close: closeSettingsDialog,
  probes: {
    hint: ['.settings-appearance .setting-note', TEXT],
    'zoom level': ['.zoom-level', TEXT],
    'reset button': ['.zoom-controls .btn:not(.btn-icon)', TEXT],
    preview: ['.font-preview', TEXT]
  }
}

const snippetHistory: Surface = {
  name: 'snippet-history',
  open: async (page) => {
    await openReviewSnippet(page)
    const actions = page.locator('#toolbar-doc-actions')
    await actions.getByRole('button', { name: 'More snippet actions' }).click()
    await page.getByRole('menuitem', { name: 'History' }).click()
    await page.locator('.hist-band .hb-text').waitFor()
    if ((await page.locator('.hist-version').count()) < 2) {
      await page.locator('.snippet-doc:visible').locator('.editor').first().click()
      await page.keyboard.press('ControlOrMeta+End')
      await page.keyboard.type(' ')
      await actions.getByRole('button', { name: 'Save', exact: true }).click()
      await page.locator('.hist-version').nth(1).waitFor()
    }
    await page.locator('.hist-version').last().click()
    await page.locator('.hist-band .btn').first().waitFor()
  },
  close: async (page) => {
    await closeReviewSnippet(page)
    await page.locator('.hist-panel').waitFor({ state: 'detached' })
  },
  probes: {
    'version label': ['.hist-version .hv-when', TEXT],
    'version time': ['.hist-version .hv-meta', TEXT],
    'selected version': ['.hist-version.on .hv-when', TEXT],
    'band text': ['.hist-band .hb-text', TEXT],
    'band meta': ['.hist-band .hb-meta', TEXT],
    'copy button': ['.hist-band .btn', TEXT],
    'lines added': ['.hist-band .hb-stats .add', TEXT],
    'lines removed': ['.hist-band .hb-stats .del', TEXT]
  }
}

export const SNIPPET_SURFACES: readonly Surface[] = [
  snippetInlineEdit,
  snippetFormat,
  snippetTagChips,
  snippetStatusBar,
  editorText,
  snippetHistory
]
