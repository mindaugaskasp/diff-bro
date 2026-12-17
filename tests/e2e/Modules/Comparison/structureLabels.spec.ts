import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSide, paneLabel, setViewOption, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

let dir = ''
test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'diffbro-structlabels-'))
})
test.afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

async function openJsonPair(app: ElectronApplication, page: Page): Promise<void> {
  const left = join(dir, 'before.json')
  const right = join(dir, 'after.json')
  writeFileSync(left, JSON.stringify({ name: 'api', port: 8080, hosts: ['a', 'b'] }, null, 2))
  writeFileSync(right, JSON.stringify({ name: 'api', port: 8443, hosts: ['a', 'c'] }, null, 2))
  await openSide(app, page, 'left', left)
  await openSide(app, page, 'right', right)
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()
}

const dropBelow = async (strip: Locator, label: Locator): Promise<number> => {
  const stripTop = await strip.evaluate((labels) => labels.getBoundingClientRect().top)
  return (await boxOf(label)).y - stripTop
}

const HALF_PIXEL = 0.5
const SIDES = ['left', 'right'] as const

test('the structure view draws both pane names inside its pane', async ({ app, page }) => {
  await openJsonPair(app, page)
  const textStrip = page.locator('.pane-labels')
  await expect(textStrip).toHaveClass(/split/)
  const textDrop = await dropBelow(textStrip, paneLabel(page, 'left'))

  await setViewOption(page, 'Structure')
  const pane = page.locator('.structure-diff')
  const strip = pane.locator('.pane-labels')
  await expect(strip).toHaveClass(/joined/)
  const paneBox = await boxOf(pane)

  for (const side of SIDES) {
    const label = pane.locator(`.pane-label[data-side="${side}"]`)
    const labelBox = await boxOf(label)
    expect(labelBox.y).toBeGreaterThanOrEqual(paneBox.y)
    expect(labelBox.y + labelBox.height).toBeLessThanOrEqual(paneBox.y + paneBox.height)
    expect(Math.abs((await dropBelow(strip, label)) - textDrop)).toBeLessThanOrEqual(HALF_PIXEL)
  }
  const arrow = await boxOf(pane.locator('.pane-sep'))
  expect(arrow.y).toBeGreaterThanOrEqual(paneBox.y)
})
