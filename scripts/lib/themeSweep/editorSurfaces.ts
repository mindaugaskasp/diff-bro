import type { Locator, Page } from '@playwright/test'
import { DIM, TEXT } from './floors.ts'
import { closeSnippetTab, showPanel } from './pageSteps.ts'
import type { Surface } from './Surface.ts'

async function newSnippetNamed(page: Page, name: string): Promise<void> {
  await showPanel(page, 'snippets')
  await page.locator('[data-tour="snippet-new"]').click()
  await page
    .getByRole('region', { name: 'New snippet' })
    .getByPlaceholder('Snippet name…')
    .fill(name)
}

const newSnippet = (page: Page): Locator => page.getByRole('region', { name: 'New snippet' })

const tabRename: Surface = {
  name: 'tab-rename',
  open: async (page) => {
    await page
      .locator('.diff-tabs')
      .getByRole('button', { name: 'New comparison', exact: true })
      .click()
    await page.locator('.diff-tabs .tab.active .tab-open').dblclick()
    await page.locator('.diff-tabs .tab-rename').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await page.locator('.diff-tabs .tab.active .tab-close').click()
  },
  probes: { 'rename text': ['.diff-tabs .tab-rename', TEXT] }
}

// The ghost has to read as secondary to the typed text while staying legible.
const snippetNameGhost: Surface = {
  name: 'snippet-name-ghost',
  open: async (page) => {
    await newSnippetNamed(page, 'Exam')
    await newSnippet(page).locator('.name-ghost').waitFor()
  },
  close: closeSnippetTab,
  probes: {
    'typed name': ['.ghost-field input', TEXT],
    'name ghost': ['.name-ghost', DIM]
  }
}

// A tag's dot is oklch(), which this parser cannot read; check:themes holds it.
const snippetHeadRow: Surface = {
  name: 'snippet-head-row',
  open: async (page) => {
    await newSnippetNamed(page, 'Standup {{today}}')
    const input = newSnippet(page).getByRole('textbox', { name: 'Add tag' })
    for (const tag of ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot']) {
      await input.fill(`${tag}-sweep-tag`)
      await input.press('Enter')
    }
    await newSnippet(page).locator('.more-chip').click()
    await page.locator('.tag-more-pop').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await closeSnippetTab(page)
  },
  probes: {
    'saves-as hint': ['.name-templates .preview', DIM],
    'tag word': ['.tag-row > .etag', TEXT],
    '+N label': ['.more-chip', TEXT]
  }
}

// caret-color is pinned to --text, so the root's text ratio is the caret's.
const renderedEditor: Surface = {
  name: 'rendered-editor',
  open: async (page) => {
    await newSnippetNamed(page, 'Rendered')
    const editor = newSnippet(page)
    await editor
      .locator('.editor-status')
      .getByRole('combobox', { name: 'Syntax' })
      .selectOption('markdown')
    await editor.locator('.editor').click()
    // Both box states: accent-color only paints once a box is ticked.
    await page.keyboard.type(
      '# Heading\n\nBody with **bold**, `mono` and [a link](https://example.com).\n\n| What | Notes |\n| --- | --- |\n| one | two |\n\n- [x] done\n- [ ] a task\n\n> quoted'
    )
    await page.getByRole('button', { name: 'Rendered', exact: true }).click()
    await page.locator('.rendered-editor').waitFor()
  },
  close: closeSnippetTab,
  probes: {
    'editable body': ['.rendered-editor', TEXT],
    heading: ['.rendered-editor .ji-h', TEXT],
    quoted: ['.rendered-editor .ji-quote', DIM],
    'task label': ['.rendered-editor .ji-task', TEXT],
    'inline code': ['.rendered-editor .ji-mono', TEXT],
    link: ['.rendered-editor .ji-link', TEXT],
    'table head': ['.rendered-editor .ji-table th', TEXT],
    'table cell': ['.rendered-editor .ji-table td', TEXT],
    'view switch (on)': ['.es-view .es-btn.on', TEXT],
    'view switch (off)': ['.es-view .es-btn:not(.on)', TEXT]
  }
}

export const EDITOR_SURFACES: readonly Surface[] = [
  tabRename,
  snippetNameGhost,
  snippetHeadRow,
  renderedEditor
]
