import type { Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  docActions,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openMenu,
  openNewSnippet,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

interface RowDrag {
  readonly fromIndex: number
  readonly toIndex: number
  readonly half?: 'above' | 'below'
}

// Synthesised DragEvents: Chromium begins no native HTML5 drag from injected
// pointer input, so page.mouse would pass with no feature at all.
const dragRowOnto = (
  page: Page,
  rowsSelector: string,
  { fromIndex, toIndex, half = 'above' }: RowDrag
): Promise<void> =>
  page.evaluate(
    ({ selector, draggedAt, targetAt, where }) => {
      const rows = [...document.querySelectorAll(selector)]
      const dragged = rows[draggedAt]
      const target = rows[targetAt]
      if (!dragged || !target)
        throw new Error(`no rows ${String(draggedAt)} and ${String(targetAt)}`)
      const transfer = new DataTransfer()
      dragged.dispatchEvent(new DragEvent('dragstart', { dataTransfer: transfer, bubbles: true }))
      const box = target.getBoundingClientRect()
      const clientY = box.top + (where === 'above' ? 2 : box.height - 2)
      for (const type of ['dragover', 'drop']) {
        target.dispatchEvent(
          new DragEvent(type, { dataTransfer: transfer, bubbles: true, clientY })
        )
      }
      dragged.dispatchEvent(new DragEvent('dragend', { dataTransfer: transfer, bubbles: true }))
    },
    { selector: rowsSelector, draggedAt: fromIndex, targetAt: toIndex, where: half }
  )

// Untagged rows sit in their own section of the tag tree (#121); a drag stays in it.
const SNIPPETS = '.snippets-section .ts-head[data-path="∅"] + .ts-rows > .row'
const names = (page: Page): Promise<string[]> => page.locator(`${SNIPPETS} .nm`).allTextContents()

// Its own rows: a spec that relies on the seeded examples skips when they change.
async function seedSnippets(page: Page, labels: readonly string[]): Promise<void> {
  for (const label of labels) {
    await openNewSnippet(page)
    const editor = page.getByRole('region', { name: 'New snippet' })
    await editor.getByPlaceholder('Snippet name…').fill(label)
    await typeInEditor(editor, `body of ${label}`)
    await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
    await expect(editor).toBeHidden()
  }
  const newest = labels.at(-1)
  if (newest === undefined) throw new Error('no snippets to seed')
  // Newest leads, so they come back in reverse of the order they were made.
  await expect(page.locator(`${SNIPPETS} .nm`).first()).toHaveText(newest)
}

test('dragging a snippet onto one above it moves it there', async ({ page }) => {
  await seedSnippets(page, ['Alpha row', 'Bravo row', 'Charlie row'])
  const before = await names(page)

  await dragRowOnto(page, SNIPPETS, { fromIndex: 2, toIndex: 0 })

  const after = await names(page)
  expect(after[0]).toBe(before[2])
  expect(after).toHaveLength(before.length)
  expect(after.toSorted()).toEqual(before.toSorted())
})

test('dropping below the last row sends it to the end', async ({ page }) => {
  await seedSnippets(page, ['Alpha row', 'Bravo row', 'Charlie row'])
  const before = await names(page)

  await dragRowOnto(page, SNIPPETS, { fromIndex: 0, toIndex: before.length - 1, half: 'below' })

  const after = await names(page)
  expect(after.at(-1)).toBe(before[0])
})

// Favourites are their own section (#121) and a drag never leaves its section;
// this catches the sections being collapsed into one list.
test('a plain snippet cannot be dropped among the favorites', async ({ page }) => {
  await seedSnippets(page, ['Alpha row', 'Bravo row', 'Charlie row'])
  const favorites = '.snippets-section .ts-head[data-path="★"] + .ts-rows > .row'
  const rows = page.locator(SNIPPETS)
  await rows.last().hover()
  await rows
    .last()
    .getByRole('button', { name: /pin to top/i })
    .click()
  await expect(page.locator(favorites)).toHaveCount(1)

  const before = await names(page)
  // Both lists in one selector: the favorite comes first in document order.
  await dragRowOnto(page, `${favorites}, ${SNIPPETS}`, { fromIndex: 1, toIndex: 0 })
  expect(await names(page)).toEqual(before)
  await expect(page.locator(favorites)).toHaveCount(1)

  // A drag inside the section still works, so this is the boundary holding.
  await dragRowOnto(page, SNIPPETS, { fromIndex: 1, toIndex: 0 })
  expect((await names(page))[0]).toBe(before[1])
})

test('the order survives a relaunch', async () => {
  const dir = freshProfileDir()
  let app = await launchApp(dir)
  try {
    let page = await firstReadyPage(app)
    await seedSnippets(page, ['Alpha row', 'Bravo row', 'Charlie row'])
    const before = await names(page)
    await dragRowOnto(page, SNIPPETS, { fromIndex: 2, toIndex: 0 })
    await expect.poll(() => names(page)).not.toEqual(before)
    const wanted = await names(page)
    await app.close()

    app = await launchApp(dir)
    page = await firstReadyPage(app)
    await expect.poll(() => names(page)).toEqual(wanted)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

// Seeding three saved diffs through the UI is slow — a vault round-trip each.
test.describe.configure({ timeout: 90_000 })

const DIFFS = 'li.diff'
const diffNames = (page: Page): Promise<string[]> =>
  page.locator(`${DIFFS} .name`).allTextContents()

async function seedDiffs(page: Page, labels: readonly string[]): Promise<void> {
  for (const label of labels) {
    // A saved tab drops the mode toggle, so each diff needs a fresh comparison;
    // through the menu, since the tab strip hides itself with one tab open.
    await openMenu(page, 'File', 'New Comparison')
    await page.getByRole('button', { name: 'Paste mode' }).click()
    await page.getByPlaceholder('Paste or type the original text').fill(`before ${label}`)
    await page.getByPlaceholder('Paste or type the changed text').fill(`after ${label}`)
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Save diff' })
    await dialog.getByLabel('Name', { exact: true }).fill(label)
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator(DIFFS, { hasText: label })).toBeVisible()
  }
}

test('a saved diff dropped in a new position stays there', async ({ page }) => {
  await seedDiffs(page, ['Diff one', 'Diff two', 'Diff three'])
  const before = await diffNames(page)
  expect(before).toHaveLength(3)

  await dragRowOnto(page, DIFFS, { fromIndex: 2, toIndex: 0 })

  await expect.poll(() => diffNames(page)).toEqual([before[2], before[0], before[1]])
})

test('a saved diff order survives a relaunch', async () => {
  const dir = freshProfileDir()
  let app = await launchApp(dir)
  try {
    let page = await firstReadyPage(app)
    await seedDiffs(page, ['Diff one', 'Diff two', 'Diff three'])
    await dragRowOnto(page, DIFFS, { fromIndex: 2, toIndex: 0 })
    const wanted = await diffNames(page)
    await app.close()

    app = await launchApp(dir)
    page = await firstReadyPage(app)
    await expect.poll(() => diffNames(page)).toEqual(wanted)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

// A row wash once had a bite out of its left side, clipped to the list's indent.
test('a row wash sits evenly inside its list, with no bite out of one side', async ({ page }) => {
  await showPanel(page, 'snippets')
  const row = page.locator('.snippets-section .ts-rows > .row').first()
  await row.waitFor()
  // Against the section, not the already-indented list.
  const { rowLeft, sectionLeft, rowRight, sectionRight } = await row.evaluate((element) => {
    const holder = element.closest('.sidebar-section')
    if (holder === null) throw new Error('the row sits in no sidebar section')
    const section = holder.getBoundingClientRect()
    const box = element.getBoundingClientRect()
    return {
      rowLeft: box.left,
      sectionLeft: section.left,
      rowRight: box.right,
      sectionRight: section.right
    }
  })
  expect(Math.abs(rowLeft - sectionLeft - (sectionRight - rowRight))).toBeLessThanOrEqual(1)
  expect(rowLeft - sectionLeft).toBeLessThanOrEqual(12)
})
