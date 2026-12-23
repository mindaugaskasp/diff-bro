import type { Page } from '@playwright/test'
import { DIM, HOVER_STEP, TEXT } from './floors.ts'
import { patchStore } from './storeEdits.ts'
import type { Surface } from './Surface.ts'

async function openTool(page: Page, tool: string, typed: string): Promise<void> {
  await patchStore(page, 'ui', { textTool: tool })
  await page.locator('.dialog .tool-panel').getByRole('textbox').first().fill(typed)
}

async function closeTool(page: Page): Promise<void> {
  await patchStore(page, 'ui', { textTool: null })
  await page.locator('.dialog .tool-panel').waitFor({ state: 'detached' })
}

// Filling leaves the field focused, so its edge is measured as the keyboard draws it.
const jsonFault: Surface = {
  name: 'tool-json-fault',
  open: async (page) => {
    await openTool(page, 'json', '{"a":')
    await page.locator('.dialog .tool-error').waitFor()
  },
  close: closeTool,
  probes: {
    'parse error': ['.dialog .tool-error', TEXT],
    'box head': ['.dialog .tool-head', TEXT],
    'focused field edge': ['.dialog .hl-text', DIM, 'outline']
  }
}

const linesOutput: Surface = {
  name: 'tool-lines-output',
  open: async (page) => {
    await openTool(page, 'lines', 'b\na')
    await page.locator('.dialog .tool-count').waitFor()
  },
  close: closeTool,
  probes: {
    'option label': ['.dialog .tool-check', TEXT],
    'line count': ['.dialog .tool-count', TEXT],
    'copy wash, hovered': ['.dialog .tool-head .btn-icon-xs', HOVER_STEP, 'step', 'hover'],
    'copy glyph, hovered': ['.dialog .tool-head .btn-icon-xs', DIM, 'text', 'hover'],
    'focused field edge': ['.dialog .tool-field.tool-box', DIM, 'outline']
  }
}

export const TOOL_SURFACES: readonly Surface[] = [jsonFault, linesOutput]
