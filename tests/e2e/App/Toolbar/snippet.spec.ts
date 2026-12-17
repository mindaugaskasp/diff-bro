import { docActions, expect, showPanel, test } from '../../Support/fixtures.ts'

test('with a snippet in front, the toolbar holds its actions and none of a comparison', async ({
  page
}) => {
  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()

  const bar = page.locator('.toolbar')
  for (const name of ['View', 'Paste mode', 'Share', 'Copy diff']) {
    await expect(bar.getByRole('button', { name, exact: true }), name).toHaveCount(0)
  }
  await expect(bar.getByRole('button', { name: 'Save', exact: true })).toHaveCount(1)
  await expect(docActions(page).getByRole('button', { name: 'Save', exact: true })).toBeVisible()
  await expect(page.locator('.snippet-doc:visible .doc-actions')).toHaveCount(0)
})

test('a snippet’s Save is its icon and its word, as a comparison’s is', async ({ page }) => {
  await page.locator('.start-surface').getByRole('button', { name: 'Pasted text' }).click()
  const comparisonSave = page.locator('.toolbar [data-action="save"]')
  await expect(comparisonSave.locator('svg')).toHaveCount(1)
  const drawn = await comparisonSave.locator('svg').innerHTML()

  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
  const snippetSave = page.locator('.toolbar [data-tour="snippet-save"]')
  await expect(snippetSave).toHaveText('Save')
  await expect(snippetSave.locator('svg')).toHaveCount(1)
  expect(await snippetSave.locator('svg').innerHTML()).toBe(drawn)
})

test('back on a comparison, the controls come back', async ({ page }) => {
  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
  await page.getByRole('button', { name: 'New comparison' }).click()
  await page.locator('.start-surface').getByRole('button', { name: 'Pasted text' }).click()
  await expect(
    page.locator('.toolbar').getByRole('button', { name: 'File mode', exact: true })
  ).toBeEnabled()
  // Nothing to change the drawing of until two texts are compared: the control keeps its place.
  await expect(
    page.locator('.toolbar').getByRole('button', { name: 'View', exact: true })
  ).toBeDisabled()
})
