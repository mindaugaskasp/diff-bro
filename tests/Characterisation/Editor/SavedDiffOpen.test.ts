import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { hasOpenedSavedDiff } from './subject'
import { activeTab, freshDesk, lockKey, pairOf, removeMain } from '../AppComposables/desk'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../src/App/RendererProcess/Vault/useVaultStore'

const HOUR = 3_600_000

const savedDiffId = async (name = 'Nightly'): Promise<string> =>
  (await useVaultStore().save(name, null, pairOf('a.txt', 'b.txt'))) ?? ''

const expiredDiffId = async (): Promise<string> =>
  (await useVaultStore().receive({
    name: 'From Ada',
    payload: pairOf('old.txt', 'new.txt'),
    createdAt: Date.now() - 2 * HOUR,
    expiresAt: Date.now() - HOUR,
    from: 'ab:cd:ef'
  })) ?? ''

beforeEach(() => {
  freshDesk()
})

afterEach(() => {
  removeMain()
})

describe('opening a saved diff', () => {
  it('opens it in a tab keyed by its vault id, named after it, marked saved', async () => {
    const id = await savedDiffId()
    expect(await hasOpenedSavedDiff(id)).toBe(true)
    expect(activeTab()).toMatchObject({ entryId: id, diffSaved: true, customTitle: 'Nightly' })
    expect(useDiffStore().left).toMatchObject({ name: 'a.txt' })
    expect(useDiffStore().right).toMatchObject({ name: 'b.txt' })
  })

  it('focuses the tab already open rather than stacking a second', async () => {
    const id = await savedDiffId()
    await hasOpenedSavedDiff(id)
    const tabs = useTabsStore()
    const opened = activeTab().id
    tabs.newTab()
    expect(await hasOpenedSavedDiff(id)).toBe(true)
    expect(tabs.activeId).toBe(opened)
    expect(tabs.tabs.filter((tab) => tab.entryId === id)).toHaveLength(1)
  })

  it('answers false for an id the vault does not hold, and opens nothing', async () => {
    const before = activeTab()
    expect(await hasOpenedSavedDiff('gone')).toBe(false)
    expect(activeTab()).toBe(before)
    expect(useTabsStore().tabs).toHaveLength(1)
  })

  it('answers false for a diff that has expired', async () => {
    const id = await expiredDiffId()
    expect(await hasOpenedSavedDiff(id)).toBe(false)
    expect(activeTab().entryId).toBeFalsy()
  })

  it('answers false when the vault key cannot be had, and opens nothing', async () => {
    const id = await savedDiffId()
    lockKey()
    expect(await hasOpenedSavedDiff(id)).toBe(false)
    expect(activeTab().entryId).toBeFalsy()
    expect(useVaultStore().keyError).toBe('vault-key-unavailable')
  })
})
