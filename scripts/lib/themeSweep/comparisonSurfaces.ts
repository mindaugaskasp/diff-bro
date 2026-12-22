import type { Page } from '@playwright/test'
import { SEPARATOR } from './floors.ts'
import { clearComparison, compareTexts } from './pageSteps.ts'
import type { Surface } from './Surface.ts'

async function viewAs(page: Page, name: string): Promise<void> {
  await page
    .locator('.toolbar')
    .getByRole('button', { name: /^View\b/ })
    .click()
  await page.getByRole('checkbox', { name, exact: true }).check()
  await page.keyboard.press('Escape')
}

// The ring is the accent on whatever the change is drawn on: a cell's warm
// wash, a node's status fill. It is held as a keyline, not as text.
const gridCurrentChange: Surface = {
  name: 'grid-current-change',
  open: async (page) => {
    await compareTexts(
      page,
      'sku,name,price\nA1,Widget,9.99\nB2,Gadget,24.50\n',
      'sku,name,price\nA1,Widget,10.49\nB2,Gadget,24.50\nD4,Doohickey,3.25\n'
    )
    await viewAs(page, 'Grid')
    await page.locator('.grid td.cell-current').first().waitFor()
  },
  close: clearComparison,
  probes: {
    'current cell ring': ['.grid td.cell-current', SEPARATOR, 'outline']
  }
}

const gridCurrentRow: Surface = {
  name: 'grid-current-row',
  open: async (page) => {
    await compareTexts(page, 'sku,name\nA1,Widget\n', 'sku,name\nA1,Widget\nD4,Doohickey\n')
    await viewAs(page, 'Grid')
    await page.locator('.grid tr.current').first().waitFor()
  },
  close: clearComparison,
  probes: {
    'current row ring': ['.grid tr.current', SEPARATOR, 'outline']
  }
}

const diagramCurrentChange: Surface = {
  name: 'diagram-current-change',
  open: async (page) => {
    await compareTexts(
      page,
      'flowchart TD\n  Ingest[Ingest] --> Validate{Valid?}\n  Validate --> Reject[Reject]\n',
      'flowchart TD\n  Ingest[Ingest] --> Validate{Valid?}\n  Validate --> Quarantine[Quarantine]\n'
    )
    await viewAs(page, 'Diagram')
    await page.locator('.dg-stage .dg-current').first().waitFor()
  },
  close: clearComparison,
  probes: {
    'current node ring': ['.dg-stage g.dg-current', SEPARATOR, 'outline']
  }
}

export const COMPARISON_SURFACES: readonly Surface[] = [
  gridCurrentChange,
  gridCurrentRow,
  diagramCurrentChange
]
