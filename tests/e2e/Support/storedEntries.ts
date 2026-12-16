import type { Page } from '@playwright/test'

type StoreEntry = Readonly<Record<string, unknown>>

const isEntry = (candidate: unknown): candidate is StoreEntry =>
  typeof candidate === 'object' && candidate !== null

// What a store holds on disk, read back through the window's own storeLoad.
export async function storedEntries(page: Page, store: string): Promise<StoreEntry[]> {
  const text: unknown = await page.evaluate((name): unknown => {
    const load: unknown = Reflect.get(window.api, 'storeLoad')
    return typeof load === 'function' ? Reflect.apply(load, window.api, [name]) : null
  }, store)
  const parsed: unknown = JSON.parse(String(text))
  const entries: unknown = isEntry(parsed) ? parsed['entries'] : undefined
  if (!Array.isArray(entries)) throw new Error(`the ${store} store holds no entries`)
  return entries.filter(isEntry)
}
