import type { Locator, Page } from '@playwright/test'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, firstReadyPage, freshProfileDir, launchApp, test } from '../../Support/fixtures.ts'
import { afterTwoFrames } from '../../Support/frames.ts'
import { expectRinged } from '../../Support/onboardingTour.ts'
import { storedEntries } from '../../Support/storedEntries.ts'

test.use({ isFreshInstall: true })

const offer = (page: Page): Locator => page.locator('.sample-offer')
const coach = (page: Page): Locator => page.locator('.coach-mark')
const ring = (page: Page): Locator => page.locator('.target-ring')
const diffSaveButton = (page: Page): Locator => page.locator('[data-tour="save"]')
const diffSaveDialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Save diff' })
const search = (page: Page): Locator => page.locator('.usb-top input[type="search"]')

async function dragChipIn(page: Page): Promise<void> {
  await expect(offer(page)).toContainText('Try it · 1 of 3')
  await offer(page)
    .locator('.so-chip', { hasText: 'config-v1.json' })
    .dragTo(page.locator('.content'))
  await expect(page.locator('.pane-label[data-side="left"]')).toHaveText('config-v1.json')
  await expect(page.locator('.pane-label[data-side="right"]')).toHaveText('config-v2.json')
}

async function withProfile(dir: string, check: (page: Page) => Promise<void>): Promise<void> {
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await page.locator('.start-surface').waitFor()
    await check(page)
  } finally {
    await app.close()
  }
}

test('drag, save and find: the whole core tour on a fresh install', async ({ page }) => {
  await expect(offer(page)).toContainText('No files handy? Drag these two into the window.')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await dragChipIn(page)
  await expect(offer(page)).toHaveCount(0)
  await expect(coach(page)).toContainText('Try it · 2 of 3')
  await expect(coach(page)).toContainText('Keep this comparison')
  await expect(coach(page).locator('.ql-kbd')).toHaveText(['Ctrl', 'S'])
  await expectRinged(page, diffSaveButton(page))

  await diffSaveButton(page).click()
  await diffSaveDialog(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(diffSaveDialog(page)).toHaveCount(0)
  const [saved] = await storedEntries(page, 'vault')
  expect(saved?.['tags']).toEqual(['example'])
  expect(saved?.['expiresAt']).toBeNull()

  await expect(coach(page)).toContainText('Try it · 3 of 3')
  await expect(coach(page)).toContainText('Find it again')
  await expectRinged(page, page.locator('[data-tour="search"]'))

  await search(page).fill('conf')
  await expect(coach(page)).toHaveCount(0)
  const done = page.locator('.tour-done')
  await expect(done).toContainText('That’s the core: compare, keep, find.')
  await expect(done).toContainText('Two more, a minute each, whenever you like:')
  await expect(done.getByRole('button', { name: /^(Snippets|Diagrams)$/ })).toHaveText([
    'Snippets',
    'Diagrams'
  ])
  await done.getByRole('button', { name: 'Close' }).click()
  await expect(done).toHaveCount(0)
})

// Save diff holds the name being typed, so Escape leaves it open and the tour waits behind it.
test('Escape during the Save step keeps the dialog and the tour', async ({ page }) => {
  await offer(page).getByRole('button', { name: 'Load them for me' }).click()
  await expect(coach(page)).toContainText('Keep this comparison')

  await diffSaveButton(page).click()
  await expect(diffSaveDialog(page)).toBeVisible()
  await expect(coach(page)).toHaveCount(0)

  await page.keyboard.press('Escape')
  await expect(diffSaveDialog(page)).toBeVisible()
  await diffSaveDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(diffSaveDialog(page)).toHaveCount(0)
  await expect(coach(page)).toContainText('Keep this comparison')
  await expectRinged(page, diffSaveButton(page))
})

test('the offer’s two actions are buttons, with no underlined link', async ({ page }) => {
  const actions = offer(page).locator('.so-actions button')
  await expect(actions).toHaveText(['Load them for me', 'Skip'])
  await expect(actions.nth(0)).toHaveClass('btn btn-sm')
  await expect(actions.nth(1)).toHaveClass('btn btn-sm btn-ghost')
  const underlines = await actions.evaluateAll((buttons) =>
    buttons.map((button) => getComputedStyle(button).textDecorationLine)
  )
  expect(underlines).toEqual(['none', 'none'])
  await expect(offer(page).locator('.so-actions')).toHaveText('Load them for meSkip')
})

test('Skip ends the tour from the coach mark', async ({ page }) => {
  await offer(page).getByRole('button', { name: 'Load them for me' }).click()
  await coach(page).getByRole('button', { name: 'Skip' }).click()
  await expect(coach(page)).toHaveCount(0)
  await expect(ring(page)).toHaveCount(0)
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.start-surface')).toBeVisible()
  await expect(offer(page)).toHaveCount(0)
})

test('Skip on the offer takes it away for good', async () => {
  const dir = freshProfileDir({ isFreshInstall: true })
  try {
    await withProfile(dir, async (page) => {
      await offer(page).getByRole('button', { name: 'Skip' }).click()
      await expect(offer(page)).toHaveCount(0)
    })
    await withProfile(dir, async (page) => {
      await expect(page.locator('.start-surface')).toBeVisible()
      await afterTwoFrames(page)
      await expect(offer(page)).toHaveCount(0)
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a finished tour is not offered again, and its sample tab is not restored', async () => {
  const dir = freshProfileDir({ isFreshInstall: true })
  try {
    await withProfile(dir, async (page) => {
      await dragChipIn(page)
      await diffSaveButton(page).click()
      await diffSaveDialog(page).getByRole('button', { name: 'Save', exact: true }).click()
      await search(page).fill('conf')
      await expect(page.locator('.tour-done')).toBeVisible()
    })
    await withProfile(dir, async (page) => {
      await expect(page.locator('.start-surface')).toBeVisible()
      await afterTwoFrames(page)
      await expect(offer(page)).toHaveCount(0)
      await expect(page.locator('.pane-label')).toHaveCount(0)
      await search(page).fill('conf')
      await expect(page.locator('li.diff', { hasText: 'config-v1.json' })).toHaveCount(1)
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('an existing profile is offered nothing', async () => {
  const dir = freshProfileDir({ isFreshInstall: true })
  const old = { showTips: true, tourStep: 8, seenVersion: '0.5.0', deferred: 0 }
  writeFileSync(join(dir, 'onboarding.json'), JSON.stringify(old))
  try {
    await withProfile(dir, async (page) => {
      await expect(page.locator('.start-surface')).toBeVisible()
      await afterTwoFrames(page)
      await expect(offer(page)).toHaveCount(0)
      await expect(coach(page)).toHaveCount(0)
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
