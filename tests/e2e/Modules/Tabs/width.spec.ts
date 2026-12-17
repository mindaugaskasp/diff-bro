import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { docActions, expect, openNewSnippet, openSide, test } from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

const tabs = (page: Page): Locator => page.locator('.diff-tabs .tab')
const chevrons = (page: Page): Locator => page.locator('.diff-tabs .scroll')
const addTab = (page: Page): Locator =>
  page.locator('.diff-tabs').getByRole('button', { name: 'New comparison', exact: true })

const FOUR = ['json', 'yaml', 'csv', 'txt']
const FIVE = [...FOUR, 'md']
const SIX_NAMES = [
  'Service architecture',
  'Feature flags',
  'Release notes 3.5',
  'Backfill script',
  'Rollout checklist',
  'Incident review'
]
const TAB_MIN = 104
const TAB_MAX = 220

async function resizeTo(app: ElectronApplication, page: Page, width: number): Promise<void> {
  const win = await app.browserWindow(page)
  await win.evaluate((shown: Electron.BrowserWindow, wide: number) => {
    shown.setBounds({ width: wide, height: 800 })
  }, width)
  await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width)
}

async function openPairs(
  ...[app, page, dir, extensions]: [ElectronApplication, Page, string, readonly string[]]
): Promise<void> {
  mkdirSync(dir, { recursive: true })
  for (const [index, extension] of extensions.entries()) {
    const [left, right] = [join(dir, `before.${extension}`), join(dir, `after.${extension}`)]
    writeFileSync(left, 'a: 1\n')
    writeFileSync(right, 'a: 2\n')
    if (index > 0) await addTab(page).click()
    await openSide(app, page, 'left', left)
    await openSide(app, page, 'right', right)
    await expect(tabs(page)).toHaveCount(index + 1)
  }
}

interface Widths {
  readonly tab: number
  readonly nameShown: number
  readonly nameWhole: number
}

const widthsOf = (tab: Locator): Promise<Widths> =>
  tab.evaluate((shown) => {
    const name = shown.querySelector('.name')
    if (name === null) throw new Error('the tab has no name')
    return {
      tab: shown.getBoundingClientRect().width,
      nameShown: name.clientWidth,
      nameWhole: name.scrollWidth
    }
  })

test('four file pairs at 1280px need no arrows, and the open tab shows its whole name', async ({
  app,
  page,
  profileDir
}) => {
  await resizeTo(app, page, 1280)
  await openPairs(app, page, join(profileDir, 'pairs'), FOUR)

  await expect(chevrons(page)).toHaveCount(0)
  await expect(tabs(page).last()).toHaveClass(/active/)
  await expect(tabs(page).last().locator('.name')).toHaveText('before ↔ after.txt')
  await expect(tabs(page).last().locator('.tab-open')).toHaveAttribute(
    'data-tip',
    /^before\.txt ↔ after\.txt/
  )

  const active = await widthsOf(tabs(page).last())
  expect(active.nameShown).toBeGreaterThanOrEqual(active.nameWhole)
  for (const tab of await tabs(page).all()) {
    const { tab: width } = await widthsOf(tab)
    expect(width).toBeGreaterThanOrEqual(TAB_MIN)
    expect(width).toBeLessThanOrEqual(TAB_MAX)
  }
})

test('tabs shrink before the strip scrolls, and the open one keeps its width', async ({
  app,
  page,
  profileDir
}) => {
  await resizeTo(app, page, 1280)
  await openPairs(app, page, join(profileDir, 'pairs'), FIVE)

  await expect(chevrons(page)).toHaveCount(0)
  await expect(tabs(page).last()).toHaveClass(/active/)
  const active = await widthsOf(tabs(page).last())
  expect(active.nameShown).toBeGreaterThanOrEqual(active.nameWhole)
  const resting = await widthsOf(tabs(page).first())
  expect(resting.tab).toBeGreaterThanOrEqual(TAB_MIN)
  expect(resting.nameShown).toBeLessThan(resting.nameWhole)
})

async function saveSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(doc, 'echo one')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(doc).toBeHidden()
}

interface TabShape {
  readonly isActive: boolean
  readonly width: number
  readonly nameShown: number
  readonly nameWhole: number
  readonly nameOverflow: string
  readonly isIconShown: boolean
}

const shapesOf = (page: Page): Promise<TabShape[]> =>
  tabs(page).evaluateAll((shown) =>
    shown.map((tab) => {
      const face = tab.querySelector('.tab-open')
      const name = tab.querySelector('.name')
      const icon = tab.querySelector('.kind')
      if (face === null || name === null || icon === null) throw new Error('not a snippet tab')
      const faceBox = face.getBoundingClientRect()
      const iconBox = icon.getBoundingClientRect()
      return {
        isActive: tab.classList.contains('active'),
        width: tab.getBoundingClientRect().width,
        nameShown: name.clientWidth,
        nameWhole: name.scrollWidth,
        nameOverflow: getComputedStyle(name).textOverflow,
        isIconShown: iconBox.top < faceBox.bottom && iconBox.bottom > faceBox.top
      }
    })
  )

test('six snippet tabs at 1280px hold the floor, and a squeezed one gives up its icon', async ({
  app,
  page
}) => {
  await resizeTo(app, page, 1280)
  for (const name of SIX_NAMES) await saveSnippet(page, name)
  await expect(tabs(page)).toHaveCount(SIX_NAMES.length)

  const shapes = await shapesOf(page)
  const resting = shapes.filter((shape) => !shape.isActive)
  const squeezed = resting.filter((shape) => shape.nameShown < shape.nameWhole)
  expect(resting).toHaveLength(SIX_NAMES.length - 1)
  expect(squeezed.length).toBeGreaterThan(0)
  for (const shape of resting) {
    expect(shape.width).toBeGreaterThanOrEqual(TAB_MIN)
    expect(shape.nameOverflow).toBe('ellipsis')
  }
  expect(squeezed.filter((shape) => shape.isIconShown)).toEqual([])

  const open = shapes.filter((shape) => shape.isActive)
  expect(open.map((shape) => shape.isIconShown)).toEqual([true])
  expect(open.filter((shape) => shape.nameShown < shape.nameWhole)).toEqual([])
})
