import type { Locator, Page } from '@playwright/test'
import { expect, paneLabel, showPanel, test } from '../../Support/fixtures.ts'

const rightEdge = (locator: Locator): Promise<number> =>
  locator.first().evaluate((element) => element.getBoundingClientRect().right)

const expectLabelInsideDivider = async (page: Page, divider: number): Promise<void> => {
  const label = await rightEdge(paneLabel(page, 'left'))
  expect(label).toBeLessThan(divider)
  expect(divider - label).toBeLessThanOrEqual(24)
}

test('in a comparison the left label ends just inside the pane divider', async ({ page }) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('one\ntwo')
  await page.getByPlaceholder('Paste or type the changed text').fill('one\nTWO')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()
  await expect(async () => {
    await expectLabelInsideDivider(page, await rightEdge(page.locator('.editor.original')))
  }).toPass()
})

test('while waiting for the second side the label ends just inside the divider', async ({
  page
}) => {
  await showPanel(page, 'snippets')
  await page.locator('.snippets-section .row[draggable="true"]').first().waitFor()
  await page.evaluate(() => {
    const row = document.querySelector('.snippets-section .row[draggable="true"]')
    const start = document.querySelector('.start-surface')
    if (row === null || start === null) throw new Error('no snippet row or no start surface')
    const transfer = new DataTransfer()
    row.dispatchEvent(new DragEvent('dragstart', { dataTransfer: transfer, bubbles: true }))
    start.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true }))
    start.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }))
  })
  await expect(page.locator('.waiting')).toBeVisible()
  await expectLabelInsideDivider(page, await rightEdge(page.locator('.wait-pane')))
})
