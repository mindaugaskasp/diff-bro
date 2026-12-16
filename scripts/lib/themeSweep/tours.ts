import type { Page } from '@playwright/test'
import { pickMenuItem } from './pageSteps.ts'
import { piniaStore, readApiValue } from './rendererBridge.ts'
import { forgetSavedSamples } from './storeEdits.ts'
import type { OnboardingStore } from './storeShapes.ts'

export async function showTourOffer(page: Page): Promise<void> {
  await pickMenuItem(page, 'Help', 'Tours…')
  await page.locator('[data-tour-row="core"] .btn').click()
  await page.locator('.sample-offer').waitFor()
}

// The registry ships no release tour, so a fixture is pushed into the store.
const RELEASE_FIXTURE = {
  id: 'fixture-release',
  introducedIn: '0.10.0',
  release: true,
  nameKey: 'onboarding.snippets.new.title',
  summaryKey: 'onboarding.snippets.new.body',
  hue: 'snippet',
  icon: 'code',
  labelKey: 'onboarding.snippets.label',
  steps: [{ id: 'new', advanceOn: 'fixture-never', target: '[data-tour="snippet-new"]' }]
}

async function shipReleaseTour(page: Page, isOffered: boolean): Promise<void> {
  const version = isOffered ? await readApiValue(page, 'appVersion') : '0.9.0'
  const onboarding = await piniaStore<OnboardingStore>(page, 'onboarding')
  await onboarding.evaluate(
    (store, { tour, shipped }) => {
      if (!store.tourOf(tour.id)) store.registry.push(tour)
      Object.assign(store, { known: [], tours: { ...store.tours, core: 'done' }, version: shipped })
    },
    { tour: RELEASE_FIXTURE, shipped: version }
  )
  await onboarding.dispose()
}

export async function showReleaseCard(page: Page): Promise<void> {
  await shipReleaseTour(page, false)
  await page.locator('[data-release-card]').waitFor()
}

export async function showToursPage(page: Page): Promise<void> {
  await shipReleaseTour(page, true)
  await pickMenuItem(page, 'Help', 'Tours…')
  await page.locator('[data-tour-row="fixture-release"] .new-badge').waitFor()
}

// The profile starts with tips off so no other surface carries one.
export async function showDailyTip(page: Page): Promise<void> {
  const onboarding = await piniaStore<OnboardingStore>(page, 'onboarding')
  await onboarding.evaluate((store) => {
    Object.assign(store, { tips: { ...store.tips, on: true, seen: [], known: [], shownOn: null } })
    store.noteFront(store.today())
  })
  await onboarding.dispose()
  await page.locator('.daily-tip').waitFor()
}

export async function putTipsAway(page: Page): Promise<void> {
  const onboarding = await piniaStore<OnboardingStore>(page, 'onboarding')
  await onboarding.evaluate((store) => {
    store.setShowTips(false)
  })
  await onboarding.dispose()
}

export async function showTipShowMe(page: Page): Promise<void> {
  await showDailyTip(page)
  await page.locator('.daily-tip').getByRole('button', { name: 'Show me' }).click()
  await page.locator('.tip-note').waitFor()
}

export async function showSaveStep(page: Page): Promise<void> {
  await showTourOffer(page)
  await page.locator('.sample-offer').getByRole('button', { name: 'Load them for me' }).click()
  await page.locator('.coach-mark').waitFor()
}

// The sample tab never asks to close, so the starting structure diff returns.
export async function leaveTour(page: Page): Promise<void> {
  const skip = page.locator('.coach-mark').getByRole('button', { name: 'Skip' })
  if (await skip.count()) await skip.click()
  await forgetSavedSamples(page)
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  await page.locator('.status-band').waitFor()
}

export async function finishCoreTour(page: Page): Promise<void> {
  await showSaveStep(page)
  await page.locator('[data-tour="save"]').click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await dialog.waitFor({ state: 'detached' })
  await page.locator('.usb-top input[type="search"]').fill('conf')
  await page.locator('.tour-done').waitFor()
}
