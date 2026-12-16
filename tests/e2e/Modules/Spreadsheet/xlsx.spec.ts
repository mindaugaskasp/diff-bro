import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { strToU8, zipSync } from 'fflate'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  closeComparison,
  expect,
  openSide,
  paneLabel,
  pickSide,
  stubSaveDialog,
  test
} from '../../Support/fixtures.ts'

// Main parses the .xlsx zip to a grid and the grid viewer needs real layout, so
// genuine workbooks are written to disk and opened through the stubbed dialog.

const XML = '<?xml version="1.0" encoding="UTF-8"?>'
const inlineCell = (ref: string, text: string): string =>
  `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`
const numberCell = (ref: string, amount: number): string =>
  `<c r="${ref}"><v>${String(amount)}</v></c>`

function buildXlsx(rowsXml: string, extra: Readonly<Record<string, string>> = {}): Buffer {
  const files: Record<string, string> = {
    'xl/workbook.xml':
      `${XML}<workbook xmlns:r="r"><sheets>` +
      '<sheet name="Budget" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      `${XML}<Relationships><Relationship Id="rId1" ` +
      'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
      'Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': `${XML}<worksheet><sheetData>${rowsXml}</sheetData></worksheet>`,
    ...extra
  }
  const entries = Object.fromEntries(
    Object.entries(files).map(([name, text]) => [name, strToU8(text)])
  )
  return Buffer.from(zipSync(entries))
}

async function heightOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox()
  if (box === null) throw new Error('the status band is not on screen')
  return box.height
}

async function topOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox()
  if (box === null) throw new Error('the row is not on screen')
  return box.y
}

// Identical numbers on screen, but the right total was pasted over its formula
// and its date column is formatted rather than raw.
const STYLES =
  `${XML}<styleSheet><cellXfs>` +
  '<xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/>' +
  '</cellXfs></styleSheet>'
const formulaSheet = (formula: string): string =>
  `<row r="1">${numberCell('A1', 45870)}${numberCell('B1', 100)}</row>` +
  `<row r="2" hidden="1">${numberCell('A2', 45871)}${numberCell('B2', 50)}</row>` +
  `<row r="3">${inlineCell('A3', 'Total')}<c r="B3">${formula}<v>150</v></c></row>`
const DATED_LEFT = buildXlsx(
  formulaSheet('<f>SUM(B1:B2)</f>').replace(/<c r="A(\d)"/g, '<c r="A$1" s="1"'),
  { 'xl/styles.xml': STYLES }
)
const DATED_RIGHT = buildXlsx(formulaSheet('').replace(/<c r="A(\d)"/g, '<c r="A$1" s="1"'), {
  'xl/styles.xml': STYLES
})

// Right: North's Q2 changed, West replaced by Central.
const LEFT = buildXlsx(
  `<row r="1">${inlineCell('A1', 'Region')}${inlineCell('B1', 'Q1')}${inlineCell('C1', 'Q2')}</row>` +
    `<row r="2">${inlineCell('A2', 'North')}${numberCell('B2', 100)}${numberCell('C2', 120)}</row>` +
    `<row r="3">${inlineCell('A3', 'West')}${numberCell('B3', 50)}${numberCell('C3', 60)}</row>`
)
const RIGHT = buildXlsx(
  `<row r="1">${inlineCell('A1', 'Region')}${inlineCell('B1', 'Q1')}${inlineCell('C1', 'Q2')}</row>` +
    `<row r="2">${inlineCell('A2', 'North')}${numberCell('B2', 100)}${numberCell('C2', 150)}</row>` +
    `<row r="3">${inlineCell('A3', 'Central')}${numberCell('B3', 40)}${numberCell('C3', 55)}</row>`
)

// One status bar under every kind of comparison: grid and text once sat at
// different heights.
test('the status bar is the same height for a grid diff as for a text diff', async ({
  app,
  page
}) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-xlsx-band-'))
  const leftPath = join(dir, 'a.xlsx')
  const rightPath = join(dir, 'b.xlsx')
  writeFileSync(leftPath, LEFT)
  writeFileSync(rightPath, RIGHT)

  try {
    await page.getByRole('button', { name: 'Paste mode' }).click()
    await page.getByPlaceholder('Paste or type the original text').fill('one\ntwo')
    await page.getByPlaceholder('Paste or type the changed text').fill('one\nTWO')
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
    const textBand = page.locator('.diff-viewer .status-band')
    await expect(textBand).toBeVisible()
    await expect(textBand).toContainText('added')
    const textHeight = await heightOf(textBand)

    await closeComparison(page)
    await openSide(app, page, 'left', leftPath)
    await openSide(app, page, 'right', rightPath)

    const gridBand = page.locator('.status-band')
    await expect(gridBand).toBeVisible()
    await expect(gridBand).toContainText('added')
    await expect(gridBand).toContainText('removed')
    expect(await heightOf(gridBand)).toBe(textHeight)
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
})

test('opens two .xlsx files and renders the aligned grid diff', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-xlsx-'))
  const leftPath = join(dir, 'budget-left.xlsx')
  const rightPath = join(dir, 'budget-right.xlsx')
  writeFileSync(leftPath, LEFT)
  writeFileSync(rightPath, RIGHT)

  try {
    await openSide(app, page, 'left', leftPath)
    await expect(paneLabel(page, 'left')).toHaveText('budget-left.xlsx')

    await openSide(app, page, 'right', rightPath)

    const tab = page.locator('.sheet-tabs .tab', { hasText: 'Budget' })
    await expect(tab).toBeVisible()
    await expect(tab.locator('.badge')).toHaveText('3')

    await expect(page.locator('.grid td.cell-chg', { hasText: '120' })).toBeVisible()
    await expect(page.locator('.grid td.cell-chg', { hasText: '150' })).toBeVisible()

    await expect(page.locator('.grid tr.removed', { hasText: 'West' })).toBeVisible()
    await expect(page.locator('.grid tr.added', { hasText: 'Central' })).toBeVisible()

    await expect(page.locator('.status-band .cells')).toHaveText('1 changed')
    await expect(page.locator('.status-band .add')).toHaveText('1 added')
    await expect(page.locator('.status-band .del')).toHaveText('1 removed')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// Every number on screen is the same, so a values-only diff called these identical.
test('catches a formula overwritten by its own value, and dates as dates', async ({
  app,
  page
}) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-xlsx-f-'))
  const leftPath = join(dir, 'model-left.xlsx')
  const rightPath = join(dir, 'model-right.xlsx')
  writeFileSync(leftPath, DATED_LEFT)
  writeFileSync(rightPath, DATED_RIGHT)

  try {
    await openSide(app, page, 'left', leftPath)
    await openSide(app, page, 'right', rightPath)
    await expect(page.locator('.grids')).toBeVisible()

    await expect(page.locator('.grid td', { hasText: '2025-08-01' }).first()).toBeVisible()
    await expect(page.locator('.grid td', { hasText: '45870' })).toHaveCount(0)

    await expect(page.locator('.grid td.has-f')).toHaveCount(1)
    await expect(page.locator('.grid td.cell-fchg').first()).toHaveText('150')
    await expect(page.locator('.status-band .cells')).toHaveText('1 changed')

    await expect(page.locator('.grid tr.row-hidden')).toHaveCount(2)

    await page.getByRole('button', { name: 'Formulas' }).click()
    await expect(page.locator('.grid td', { hasText: '=SUM(B1:B2)' })).toBeVisible()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

const COL_LEFT = buildXlsx(
  `<row r="1">${inlineCell('A1', 'Region')}${inlineCell('B1', 'Q1')}${inlineCell('C1', 'Q2')}</row>` +
    `<row r="2">${inlineCell('A2', 'North')}${numberCell('B2', 100)}${numberCell('C2', 120)}</row>` +
    `<row r="3">${inlineCell('A3', 'South')}${numberCell('B3', 70)}${numberCell('C3', 90)}</row>`
)
const COL_RIGHT = buildXlsx(
  `<row r="1">${inlineCell('A1', 'Region')}${inlineCell('B1', 'Q1')}` +
    `${inlineCell('C1', 'Forecast')}${inlineCell('D1', 'Q2')}</row>` +
    `<row r="2">${inlineCell('A2', 'North')}${numberCell('B2', 100)}${numberCell('C2', 111)}${numberCell('D2', 120)}</row>` +
    `<row r="3">${inlineCell('A3', 'South')}${numberCell('B3', 70)}${numberCell('C3', 88)}${numberCell('D3', 90.004)}</row>`
)

test('aligns columns across an insert and forgives sub-material noise', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-xlsx-c-'))
  const leftPath = join(dir, 'cols-left.xlsx')
  const rightPath = join(dir, 'cols-right.xlsx')
  writeFileSync(leftPath, COL_LEFT)
  writeFileSync(rightPath, COL_RIGHT)

  try {
    await openSide(app, page, 'left', leftPath)
    await openSide(app, page, 'right', rightPath)
    await expect(page.locator('.grids')).toBeVisible()

    await expect(page.locator('.status-band .cols')).toHaveText('1 moved')
    await expect(page.locator('.status-band .cells')).toHaveText('1 changed')
    await expect(page.locator('.grid thead th.col-added')).toHaveCount(1)
    await expect(page.locator('.grid thead th.ghost-col')).toHaveCount(1)

    await page.locator('.seg-opt', { hasText: '±0.01' }).click()
    await expect(page.locator('.status-band .cells')).toHaveText('0 changed')
    await expect(page.locator('.status-band .cols')).toHaveText('1 moved')

    // An empty custom tolerance compares exactly rather than forgiving everything.
    await page.locator('.seg-opt', { hasText: 'Custom' }).click()
    const tolerance = page.getByLabel('Custom tolerance')
    const unit = (name: string): Locator =>
      page.getByRole('group', { name: 'Unit' }).getByRole('button', { name })
    await expect(tolerance).toBeVisible()
    await expect(page.locator('.status-band .cells')).toHaveText('1 changed')

    // 0.004 of 90 is ~0.0044%.
    await unit('abs').click()
    await tolerance.fill('0.001')
    await expect(page.locator('.status-band .cells')).toHaveText('1 changed')
    await tolerance.fill('0.01')
    await expect(page.locator('.status-band .cells')).toHaveText('0 changed')

    await unit('%').click()
    await tolerance.fill('0.001')
    await expect(page.locator('.status-band .cells')).toHaveText('1 changed')
    await tolerance.fill('0.01')
    await expect(page.locator('.status-band .cells')).toHaveText('0 changed')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('exports the change register as a CSV', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-xlsx-reg-'))
  const leftPath = join(dir, 'cols-left.xlsx')
  const rightPath = join(dir, 'cols-right.xlsx')
  const out = join(dir, 'register.csv')
  writeFileSync(leftPath, COL_LEFT)
  writeFileSync(rightPath, COL_RIGHT)

  try {
    await openSide(app, page, 'left', leftPath)
    await openSide(app, page, 'right', rightPath)
    await expect(page.locator('.grids')).toBeVisible()

    await stubSaveDialog(app, out)
    await page.getByRole('button', { name: 'Register' }).click()
    await expect(page.locator('.notice')).toContainText('Exported')

    const csv = readFileSync(out, 'utf8')
    expect(csv.split('\r\n')[0]).toBe('Sheet,Cell,Column,Change,Before,After')
    expect(csv).toContain('Column added')
    expect(csv).toContain('Forecast')
    expect(csv).toContain('Q2,Value,90,90.004')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('rejects a corrupt .xlsx with a notice instead of loading it', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-xlsx-'))
  const badPath = join(dir, 'broken.xlsx')
  // Valid zip magic so it reaches the parser, but not a workbook.
  writeFileSync(badPath, Buffer.from(zipSync({ 'junk.txt': strToU8('nope') })))

  try {
    await pickSide(app, 'left', [badPath])
    await expect(page.locator('.notice')).toContainText('broken.xlsx')
    await expect(paneLabel(page, 'left')).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// The grid registers its own scroller, so the export stitches it like a tall diff.
test('exports the spreadsheet grid as a stitched picture', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-xlsx-img-'))
  const leftPath = join(dir, 'budget-left.xlsx')
  const rightPath = join(dir, 'budget-right.xlsx')
  writeFileSync(leftPath, LEFT)
  writeFileSync(rightPath, RIGHT)
  try {
    await openSide(app, page, 'left', leftPath)
    await openSide(app, page, 'right', rightPath)
    await expect(page.locator('.grids')).toBeVisible()

    const image = page.getByRole('button', { name: /^Capture/ })
    await expect(image).toBeEnabled()
    await image.click()

    const shot = page.locator('.shot img')
    await expect(shot).toBeVisible()
    await expect(shot).toHaveAttribute('src', /^data:image\/png;base64,/)
    await expect(page.locator('.dialog-note').first()).toContainText(/\d+ × \d+ screenshot/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// A titled ledger, re-sorted between the files: changed end to end under whole-row
// matching, one moved amount and one dropped line keyed on Account + Centre.
const ledgerRow = (...[row, account, centre, amount]: [number, string, string, number]): string =>
  `<row r="${String(row)}">${inlineCell(`A${String(row)}`, account)}${inlineCell(`B${String(row)}`, centre)}` +
  `${numberCell(`C${String(row)}`, amount)}</row>`
const LEDGER_HEAD =
  `<row r="1">${inlineCell('A1', 'Trial balance as at 30 Jun 2025')}</row>` +
  `<row r="2">${inlineCell('A2', 'Account')}${inlineCell('B2', 'Centre')}` +
  `${inlineCell('C2', 'Amount')}</row>`
const LEDGER_LEFT = buildXlsx(
  LEDGER_HEAD +
    ledgerRow(3, '1001', 'EMEA', 500) +
    ledgerRow(4, '1001', 'APAC', 300) +
    ledgerRow(5, '1200', 'EMEA', 120) +
    ledgerRow(6, '4000', 'EMEA', 900)
)
const LEDGER_RIGHT = buildXlsx(
  LEDGER_HEAD +
    ledgerRow(3, '4000', 'EMEA', 900) +
    ledgerRow(4, '1200', 'EMEA', 155) +
    ledgerRow(5, '1001', 'APAC', 300)
)

async function openLedger(...[app, page, dir]: [ElectronApplication, Page, string]): Promise<void> {
  const leftPath = join(dir, 'ledger-before.xlsx')
  const rightPath = join(dir, 'ledger-after.xlsx')
  writeFileSync(leftPath, LEDGER_LEFT)
  writeFileSync(rightPath, LEDGER_RIGHT)
  await openSide(app, page, 'left', leftPath)
  await openSide(app, page, 'right', rightPath)
  await expect(page.locator('.grids')).toBeVisible()
}

test('pairs re-sorted rows once the key columns are named', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-xlsx-key-'))
  try {
    await openLedger(app, page, dir)

    await expect(page.locator('.status-band')).toContainText('Header row 2')

    const band = page.locator('.status-band')
    await expect(band).toContainText('3 removed')

    await page.getByTestId('row-match').click()
    const panel = page.locator('.popover')
    await expect(panel).toContainText('Rows pair by their whole contents')
    await panel.getByRole('checkbox').nth(0).check()
    await expect(panel).toContainText('appears more than once')

    await panel.getByRole('checkbox').nth(1).check()
    await expect(panel).not.toContainText('appears more than once')
    await expect(panel).toContainText('Rows pair by the ticked columns')
    await expect(page.getByTestId('row-match').locator('.btn-count')).toHaveText('2')

    await page.keyboard.press('Escape')
    await expect(band).toContainText('1 changed')
    await expect(band).toContainText('1 removed')
    await expect(band).toContainText('0 added')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// The grids are two <table>s, so :hover in one cannot reach the aligned row in the other.
test('hovering a row marks the same row in both grids', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-xlsx-hover-'))
  try {
    await openLedger(app, page, dir)

    const leftRows = page.locator('.grids > :first-child tbody tr')
    const rightRows = page.locator('.grids > :nth-child(2) tbody tr')
    await expect(page.locator('tbody tr.hover')).toHaveCount(0)

    await leftRows.nth(2).hover()
    await expect(leftRows.nth(2)).toHaveClass(/hover/)
    await expect(rightRows.nth(2)).toHaveClass(/hover/)
    await expect(page.locator('tbody tr.hover')).toHaveCount(2)

    const leftTop = await topOf(leftRows.nth(2))
    const rightTop = await topOf(rightRows.nth(2))
    expect(Math.abs(leftTop - rightTop)).toBeLessThan(1)

    const outline = await rightRows.nth(2).evaluate((row) => getComputedStyle(row).outlineWidth)
    expect(Number.parseFloat(outline)).toBeGreaterThan(0)

    await page.locator('.sheet-bar').hover()
    await expect(page.locator('tbody tr.hover')).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
