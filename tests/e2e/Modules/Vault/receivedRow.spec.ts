import type { Locator, Page } from '@playwright/test'
import { boxOf } from '../../Support/boxOf.ts'
import { inStores } from '../../Support/dialogOpeners.ts'
import { enterPasteMode, expect, showPanel, test } from '../../Support/fixtures.ts'
import { afterTwoFrames } from '../../Support/frames.ts'

const SENDER = 'Bob — Platform team'
const TAGS = ['json', 'release-candidate', 'backend-services', 'reviewed']

async function saveTaggedDiff(page: Page, name: string): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('{\n  "a": 1\n}')
  await page.getByPlaceholder('Paste or type the changed text').fill('{\n  "a": 2\n}')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  for (const tag of TAGS) {
    await dialog.getByPlaceholder('Add a tag…').fill(tag)
    await dialog.getByPlaceholder('Add a tag…').press('Enter')
  }
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name }).first()).toBeVisible()
}

// A row someone sent, under one of its tags: the other three are its to draw.
async function receivedRow(page: Page, sender: string): Promise<Locator> {
  await saveTaggedDiff(page, 'E2E received config')
  await inStores(page, `st('vault').entries[0].from = a`, sender)
  await showPanel(page, 'diffs')
  await page
    .locator('.whose')
    .getByRole('button', { name: /^Received/ })
    .click()
  const row = page.locator('li.diff.external', { hasText: 'E2E received config' }).first()
  await expect(row.locator('.from')).toHaveText(`from ${sender}`)
  await afterTwoFrames(page)
  return row
}

const clippedBy = (part: Locator): Promise<number> =>
  part.evaluate((node) => node.scrollWidth - node.clientWidth)

test('a received row shows its sender whole, and its tags give way to a count', async ({
  page
}) => {
  const row = await receivedRow(page, 'Bob Okafor')
  expect(await clippedBy(row.locator('.from'))).toBeLessThanOrEqual(0)
  await expect(row.locator('.row-kind')).toContainText('Plain text')
  await expect(row.locator('.tw-more')).toBeVisible()
  expect(await row.locator('.tag-word').count()).toBeLessThan(TAGS.length - 1)

  const [meta, kind, from, mark, more] = await Promise.all(
    ['.row-meta', '.row-kind', '.from', '.trust-mark', '.tw-more'].map((part) =>
      boxOf(row.locator(part))
    )
  )
  if (!meta || !kind || !from || !mark || !more) throw new Error('a part of the row is missing')
  expect(kind.x).toBeLessThan(from.x)
  expect(mark.x).toBeGreaterThanOrEqual(from.x + from.width)
  expect(more.x + more.width).toBeLessThanOrEqual(meta.x + meta.width + 0.5)
})

test('only a sender too long for the row alone is cut, after every tag has gone', async ({
  page
}) => {
  const row = await receivedRow(page, `${SENDER} of the release engineering guild in Vilnius`)
  await expect(row.locator('.tag-word')).toHaveCount(0)
  expect(await clippedBy(row.locator('.from'))).toBeGreaterThan(0)
  await expect(row.locator('.trust-mark')).toBeVisible()
})
