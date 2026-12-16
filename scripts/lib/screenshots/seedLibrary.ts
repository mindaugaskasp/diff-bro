import type { Page } from '@playwright/test'
import { SNIPPETS, externalDiffs, savedDiffs } from '../seedFixtures.ts'
import { sealDiffs, sealSnippets } from './sealedEntries.ts'
import { tagRegistry } from './tagRegistry.ts'

declare const window: {
  readonly api: { readonly storeSave: (name: string, contents: string) => Promise<unknown> }
}

// A throwaway profile is a fresh install; this makes it an existing one, with no daily tip.
const SETTLED_ONBOARDING = {
  schema: 2,
  offerTours: true,
  tours: {},
  offer: false,
  tips: { on: false }
}

async function saveStore(page: Page, name: string, contents: string): Promise<void> {
  await page.evaluate(
    async (request): Promise<void> => {
      await window.api.storeSave(request.name, request.contents)
    },
    { name, contents }
  )
}

async function saveLibrary(page: Page): Promise<void> {
  const now = Date.now()
  const registry = tagRegistry()
  const context = { page, registry }
  const snippetEntries = await sealSnippets(context, SNIPPETS)
  const vaultEntries = await sealDiffs(context, [...savedDiffs(now), ...externalDiffs(now)])
  const tags = registry.tagStyles()
  await saveStore(page, 'snippets', JSON.stringify({ tags, entries: snippetEntries }))
  await saveStore(page, 'vault', JSON.stringify({ entries: vaultEntries }))
  await saveStore(page, 'theme', 'dark')
  await saveStore(page, 'onboarding', JSON.stringify(SETTLED_ONBOARDING))
}

export async function seedLibrary(page: Page): Promise<void> {
  await saveLibrary(page)
  await page.reload()
  await page.locator('.home-row').first().waitFor({ state: 'visible' })
  if ((await page.locator('.coach-mark, .sample-offer, .daily-tip').count()) > 0) {
    throw new Error('the onboarding tour or a daily tip is showing — screenshots would carry it')
  }
}
