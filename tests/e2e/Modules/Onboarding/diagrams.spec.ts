import type { Locator, Page } from '@playwright/test'
import { docActions, expect, test } from '../../Support/fixtures.ts'
import { expectRinged, finishCoreTour } from '../../Support/onboardingTour.ts'
import { storedEntries } from '../../Support/storedEntries.ts'
import { boxOf } from '../../Support/boxOf.ts'

test.use({ isFreshInstall: true })

const ORIGINAL = 'Example — Mermaid diagram'
const VERSION_TWO = 'Example — Mermaid diagram, v2'

const coach = (page: Page): Locator => page.locator('.coach-mark')
const snippetRow = (page: Page, name: string): Locator =>
  page.locator('.snippets-section .row').filter({
    has: page.locator('.nm', { hasText: new RegExp(`^${name}$`) })
  })
const compareWith = (page: Page): Locator =>
  docActions(page).getByRole('button', { name: 'Compare with…' })
const rightPane = (page: Page): Locator => page.locator('[data-tour="pane-right"]')

async function startFromDoneCard(page: Page): Promise<void> {
  await finishCoreTour(page)
  await page.locator('.tour-done').getByRole('button', { name: 'Diagrams', exact: true }).click()
  await expect(coach(page)).toContainText('Diagrams · 1 of 3')
}

async function openAndCompare(page: Page): Promise<void> {
  await expect(coach(page)).toContainText('Open the example diagram')
  await expectRinged(page, snippetRow(page, ORIGINAL))
  await snippetRow(page, ORIGINAL).locator('.entry').click()

  await expect(coach(page)).toContainText('Diagrams · 2 of 3')
  await expect(coach(page)).toContainText('Compare it with another version')
  await expectRinged(page, compareWith(page))
  await compareWith(page).click()
  await expect(page.locator('.pane-label[data-side="left"]')).toHaveText(ORIGINAL)
}

test('the v2 example is in a fresh library, tagged example', async ({ page }) => {
  await page.locator('.start-surface').waitFor()
  const stored = await storedEntries(page, 'snippets')
  const versionTwo = stored.find((entry) => entry['name'] === VERSION_TWO)
  expect(versionTwo?.['tags']).toContain('example')
  expect(versionTwo?.['language']).toBe('mermaid')
})

test('open, Compare with…, drag v2 onto the right: the diagram comparison', async ({ page }) => {
  await startFromDoneCard(page)
  await openAndCompare(page)

  await expect(coach(page)).toContainText('Diagrams · 3 of 3')
  await expect(coach(page)).toContainText('Drop v2 here')
  await expect(coach(page).locator('.cm-name')).toHaveText(VERSION_TWO)
  await expect(page.locator('.target-ring.zone')).toHaveCount(1)
  await expectRinged(page, rightPane(page), page.locator('.target-ring.zone'))
  await expectRinged(page, snippetRow(page, VERSION_TWO), page.locator('.target-ring:not(.zone)'))
  const zone = await boxOf(rightPane(page))
  const mark = await boxOf(coach(page))
  expect(mark.x).toBeGreaterThan(zone.x)
  expect(mark.x + mark.width).toBeLessThan(zone.x + zone.width)

  await snippetRow(page, VERSION_TWO).dragTo(rightPane(page))

  await expect(page.locator('.pane-label[data-side="right"]')).toHaveText(VERSION_TWO)
  await expect(page.locator('.dgv')).toBeVisible()
  await expect(coach(page)).toHaveCount(0)
  const done = page.locator('.tour-done')
  await expect(done).toContainText('Every change, marked on the picture')
  await expect(done).toContainText('Added, removed and changed nodes are coloured.')
  await done.getByRole('button', { name: 'Close' }).click()
  await expect(done).toHaveCount(0)
})

test('closing the comparison before the drop ends the tour quietly', async ({ page }) => {
  await startFromDoneCard(page)
  await openAndCompare(page)
  await expect(coach(page)).toContainText('Drop v2 here')
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  const ask = page.getByRole('dialog')
  if ((await ask.count()) > 0) await ask.getByRole('button', { name: /Close/ }).first().click()
  await expect(coach(page)).toHaveCount(0)
  await expect(page.locator('.tour-done')).toHaveCount(0)
})
