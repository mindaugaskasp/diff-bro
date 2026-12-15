import {
  test,
  expect,
  clickAppMenuItem,
  openNewSnippet,
  openSide,
  setViewOption
} from './fixtures.mjs'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

// View ▸ Zoom scales what is being read, on every surface that draws a document.
const ZOOMED_TWICE = 1.25

const fontPx = (locator) => locator.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
const widthPx = (locator) => locator.evaluate((el) => el.getBoundingClientRect().width)
const heightPx = (locator) => locator.evaluate((el) => el.getBoundingClientRect().height)

async function zoomInTwice(app) {
  await clickAppMenuItem(app, 'Zoom In')
  await clickAppMenuItem(app, 'Zoom In')
}

async function expectGrows(app, measure, digits) {
  const base = await measure()
  await zoomInTwice(app)
  await expect.poll(measure).toBeCloseTo(base * ZOOMED_TWICE, digits)
  await clickAppMenuItem(app, 'Reset Zoom')
  await expect.poll(measure).toBeCloseTo(base, digits)
}

const expectScaled = (app, locator) => expectGrows(app, () => fontPx(locator), 1)
const expectDrawnLarger = (app, locator) => expectGrows(app, () => widthPx(locator), 0)

function withFiles(prefix, files, run) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  const paths = files.map(([name, text]) => {
    const path = join(dir, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
    return path
  })
  return run(paths).finally(() => rmSync(dir, { recursive: true, force: true }))
}

async function openPair(app, page, [left, right]) {
  await openSide(app, page, 'left', [left])
  await openSide(app, page, 'right', [right])
}

async function newSnippet(page, language) {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(`Zoomed ${language}`)
  await editor
    .locator('.editor-status')
    .getByRole('combobox', { name: 'Syntax' })
    .selectOption(language)
  return editor
}

test('the rendered Markdown view follows the zoom', async ({ app, page }) => {
  const editor = await newSnippet(page, 'markdown')
  await page.getByRole('button', { name: 'Plain', exact: true }).click()
  await editor.locator('.editor').click()
  await page.keyboard.type('# Title')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.keyboard.type('A paragraph to read.')
  await page.getByRole('button', { name: 'Rendered', exact: true }).click()

  const rendered = page.locator('.rendered-editor')
  const paragraph = rendered.locator('p', { hasText: 'A paragraph to read.' })
  await expect(paragraph).toBeVisible()
  await expectScaled(app, paragraph)
  await expectScaled(app, rendered.locator('h1'))
})

const lockfile = (version) =>
  JSON.stringify({
    lockfileVersion: 3,
    name: 'demo',
    packages: {
      '': { name: 'demo', dependencies: { vue: '^3.4.0' } },
      'node_modules/vue': { version, license: 'MIT' }
    }
  })

test('the dependency comparison follows the zoom', async ({ app, page }) => {
  const files = [
    ['before/package-lock.json', lockfile('3.4.21')],
    ['after/package-lock.json', lockfile('3.5.13')]
  ]
  await withFiles('diffbro-zoom-deps-', files, async (paths) => {
    await openPair(app, page, paths)
    const row = page.locator('.deps-row').first()
    await expect(row).toBeVisible({ timeout: 20000 })
    await expectScaled(app, row.locator('.deps-name'))
    await expectScaled(app, row.locator('.deps-move'))
    const tag = row.locator('.deps-tag').first()
    await expectGrows(app, () => heightPx(tag), 0)
  })
})

test('a diagram comparison and its change list follow the zoom', async ({ app, page }) => {
  const files = [
    ['flow-v1.mmd', 'flowchart TD\n  Ingest --> Publish'],
    ['flow-v2.mmd', 'flowchart TD\n  Ingest --> Enrich\n  Enrich --> Publish']
  ]
  await withFiles('diffbro-zoom-mmd-', files, async (paths) => {
    await openPair(app, page, paths)
    const drawing = page.locator('.dg-stage svg').first()
    await expect(drawing).toBeVisible({ timeout: 20000 })
    await expectDrawnLarger(app, drawing)
    await page.getByRole('button', { name: 'Show the change list' }).click()
    await expectScaled(app, page.locator('.dg-register .regrow').first())
  })
})

test('the snippet diagram preview follows the zoom', async ({ app, page }) => {
  const editor = await newSnippet(page, 'mermaid')
  await editor.locator('.editor').click()
  await page.keyboard.type('flowchart TD\nA --> B')
  const drawing = page.locator('.mmd-preview-body svg').first()
  await expect(drawing).toBeVisible({ timeout: 20000 })
  await expectDrawnLarger(app, drawing)
})

test('the paste boxes follow the zoom', async ({ app, page }) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await expectScaled(app, page.getByPlaceholder('Paste or type the original text'))
})

test('a grid’s column and row headers follow the zoom', async ({ app, page }) => {
  const files = [
    ['a.csv', 'id,name\n1,alpha\n'],
    ['b.csv', 'id,name\n1,ALPHA\n']
  ]
  await withFiles('diffbro-zoom-grid-', files, async (paths) => {
    await openPair(app, page, paths)
    const grid = page.locator('.grid').first()
    await expect(grid).toBeVisible()
    await expectScaled(app, grid.locator('thead th').first())
    await expectScaled(app, grid.locator('.rownum').first())
  })
})

test('a structure comparison’s type labels follow the zoom', async ({ app, page }) => {
  const files = [
    ['a.json', '{"port": 1}'],
    ['b.json', '{"port": "1"}']
  ]
  await withFiles('diffbro-zoom-tree-', files, async (paths) => {
    await openPair(app, page, paths)
    await setViewOption(page, 'Structure')
    const retyped = page.locator('.sd-type').first()
    await expect(retyped).toBeVisible()
    await expectScaled(app, retyped)
  })
})
