import { describe, expect, it } from 'vitest'
import { openLibraryWorld } from '../libraryWorld'

describe('importing a picked file the picker gave no name', () => {
  it('keeps its text as one snippet under the fallback name', async () => {
    const { store } = openLibraryWorld({ picked: { content: 'echo hi' } })
    expect(await store.importFromFile()).toEqual({ ok: true, ['value']: 1 })
    expect(store.entries.map((entry) => entry.name)).toEqual(['Imported snippet'])
  })
})

describe('seeding the examples while the keychain refuses', () => {
  it('is refused with why, and keeps nothing', async () => {
    const { store } = openLibraryWorld({ isLocked: true })
    expect(await store.seedExamples()).toEqual({ ok: false, error: 'locked' })
    expect(store.keyError).toBe('locked')
    expect(store.entries).toEqual([])
  })
})
