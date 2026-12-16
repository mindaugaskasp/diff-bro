import type { ElectronApplication, Locator, Page } from '@playwright/test'
import {
  docActions,
  enablePython,
  expect,
  newSnippetButton,
  outputPane,
  PYTHON,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { focusEditor } from '../../Support/monaco.ts'

test.skip(PYTHON === null, 'needs python3 on the machine')

const SCRIPT = [
  '#!/usr/bin/env python3',
  '# totals',
  'orders = [3, 1, 2]',
  'print(len(orders))',
  'for o in orders:',
  '    print(o * 10)',
  '',
  'print("sent")'
].join('\n')

const pane = outputPane
const lineNumber = (page: Page, line: number): Locator =>
  page
    .locator('.snippet-doc:visible .line-numbers')
    .filter({ hasText: new RegExp(`^${String(line)}$`) })

async function openScript(app: ElectronApplication, page: Page): Promise<void> {
  await enablePython(app, page)
  await showPanel(page, 'snippets')
  await newSnippetButton(page).click()
  const doc = page.getByRole('region', { name: 'New snippet' })
  await focusEditor(doc)
  await app.evaluate(({ clipboard }, text) => {
    clipboard.writeText(text)
  }, SCRIPT)
  await page.keyboard.press('ControlOrMeta+v')
  await expect(docActions(page).getByRole('button', { name: 'Run', exact: true })).toBeVisible()
}

test('hovering a block line offers to run up to its end, and runs exactly that', async ({
  app,
  page
}) => {
  await openScript(app, page)
  await lineNumber(page, 5).hover()
  const play = page.getByRole('button', { name: 'Run up to line 6' })
  await expect(play).toBeVisible()
  await play.click()
  await expect(pane(page)).toContainText('Finished')
  await expect(pane(page)).toContainText('Up to line 6')
  await expect(pane(page).locator('.run-out')).toHaveText('3\n30\n10\n20\n', {
    useInnerText: false
  })
})

test('a comment or blank line gets no button', async ({ app, page }) => {
  await openScript(app, page)
  for (const line of [1, 2, 7]) {
    await lineNumber(page, line).hover()
    await expect(page.locator('.run-gutter')).toHaveCount(0)
  }
  await lineNumber(page, 4).hover()
  await expect(page.getByRole('button', { name: 'Run up to line 4' })).toBeVisible()
})

test('Run again repeats a line run, and toolbar Run still runs everything', async ({
  app,
  page
}) => {
  await openScript(app, page)
  await lineNumber(page, 4).hover()
  await page.getByRole('button', { name: 'Run up to line 4' }).click()
  await expect(pane(page).locator('.run-out')).toHaveText('3\n', { useInnerText: false })
  await pane(page).getByRole('button', { name: 'Run again' }).click()
  await expect(pane(page)).toContainText('Up to line 4')
  await expect(pane(page).locator('.run-out')).toHaveText('3\n', { useInnerText: false })

  await docActions(page).getByRole('button', { name: 'Run', exact: true }).click()
  await expect(pane(page).locator('.run-out')).toContainText('sent')
  await expect(pane(page)).not.toContainText('Up to line')
})
